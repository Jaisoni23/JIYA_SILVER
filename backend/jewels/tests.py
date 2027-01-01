import os
from io import StringIO
from datetime import timedelta
from decimal import Decimal
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from .models import Category, Order, OrderItem, Product, ProductReview, PromoCode, ReturnRequest


class BootstrapAppTests(TestCase):
    @patch("jewels.management.commands.bootstrap_app.call_command")
    def test_bootstrap_creates_admin_and_preserves_credentials_on_restart(self, seed_catalog):
        output = StringIO()
        env = {
            "DJANGO_ADMIN_USERNAME": "first-run-admin",
            "DJANGO_ADMIN_EMAIL": "first-run@example.com",
            "DJANGO_ADMIN_PASSWORD": "",
        }

        generated_password = "N7#vQ2!mZ6@tP4$wR8"
        with patch.dict(os.environ, env), patch(
            "jewels.management.commands.bootstrap_app.secrets.token_urlsafe",
            return_value=generated_password,
        ) as generate_password:
            call_command("bootstrap_app", stdout=output)
            admin_user = get_user_model().objects.get(username="first-run-admin")
            self.assertTrue(admin_user.is_superuser)
            self.assertTrue(admin_user.check_password(generated_password))
            self.assertIn("Frontend: http://localhost:3001/", output.getvalue())
            self.assertIn("Admin panel: http://localhost:8010/admin/", output.getvalue())
            self.assertIn(generated_password, output.getvalue())

            output.seek(0)
            output.truncate(0)
            call_command("bootstrap_app", stdout=output)

        self.assertEqual(get_user_model().objects.filter(username="first-run-admin").count(), 1)
        self.assertTrue(admin_user.check_password(generated_password))
        self.assertNotIn(generated_password, output.getvalue())
        generate_password.assert_called_once_with(18)
        self.assertEqual(seed_catalog.call_count, 2)


class StorefrontAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.category = Category.objects.create(name="Rings")
        self.product = Product.objects.create(
            category=self.category,
            name="Silver band",
            sku="RING-001",
            net_weight_grams=Decimal("4.00"),
            stock_quantity=5,
            manual_price=Decimal("1200.00"),
        )
        self.user = get_user_model().objects.create_user(
            username="customer@example.com",
            email="customer@example.com",
            first_name="Customer",
            password="strong-test-password-123",
        )
        self.client.force_authenticate(self.user)

    def test_root_redirects_to_admin(self):
        response = self.client.get("/")
        self.assertRedirects(response, "/admin/", fetch_redirect_response=False)

    def test_email_registration_and_login(self):
        self.client.force_authenticate(user=None)
        response = self.client.post(
            "/api/auth/register/",
            {
                "full_name": "New Customer",
                "email": "new@example.com",
                "password": "strong-test-password-456",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        self.assertIn("token", response.data)

        self.client.credentials()
        response = self.client.post(
            "/api/auth/login/",
            {"email": "new@example.com", "password": "strong-test-password-456"},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertIn("token", response.data)

    def test_checkout_generates_downloadable_invoice_and_uses_admin_price(self):
        response = self.client.post(
            "/api/checkout/",
            {"items": [{"product_id": self.product.id, "quantity": 2}]},
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        self.assertEqual(Decimal(response.data["total"]), Decimal("2400.00"))
        self.assertFalse(response.data["invoice_email_sent"])
        self.product.refresh_from_db()
        self.assertEqual(self.product.stock_quantity, 3)

        invoice = self.client.get(f"/api/orders/{response.data['order_id']}/invoice/")
        self.assertEqual(invoice.status_code, 200)
        self.assertEqual(invoice["Content-Type"], "application/pdf")
        self.assertTrue(invoice.content.startswith(b"%PDF"))

    def test_coupon_is_recorded_at_checkout_and_cannot_be_reused(self):
        PromoCode.objects.create(
            code="WELCOME",
            discount_type="percent",
            discount_value=Decimal("10"),
            max_uses=1,
        )
        response = self.client.post(
            "/api/checkout/",
            {"promo_code": "WELCOME", "items": [{"product_id": self.product.id, "quantity": 1}]},
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        self.assertEqual(Decimal(response.data["discount_amount"]), Decimal("120.00"))
        retry = self.client.post(
            "/api/checkout/",
            {"promo_code": "WELCOME", "items": [{"product_id": self.product.id, "quantity": 1}]},
            format="json",
        )
        self.assertEqual(retry.status_code, 400)
        second_user = get_user_model().objects.create_user(
            username="second@example.com",
            email="second@example.com",
            password="strong-test-password-789",
        )
        self.client.force_authenticate(second_user)
        exhausted = self.client.post(
            "/api/checkout/",
            {"promo_code": "WELCOME", "items": [{"product_id": self.product.id, "quantity": 1}]},
            format="json",
        )
        self.assertEqual(exhausted.status_code, 400)

    def test_only_purchasers_can_review_and_delivered_items_can_be_returned(self):
        order = Order.objects.create(
            customer=self.user,
            customer_name=self.user.first_name,
            customer_email=self.user.email,
            total=Decimal("1200.00"),
            subtotal=Decimal("1200.00"),
            payment_status="paid",
            fulfillment_status="delivered",
        )
        item = OrderItem.objects.create(
            order=order, product=self.product, quantity=1, unit_price=Decimal("1200.00")
        )
        review = self.client.post(
            f"/api/products/{self.product.slug}/reviews/",
            {"rating": 5, "comment": "Beautiful"},
            format="json",
        )
        self.assertEqual(review.status_code, 201)
        self.assertTrue(ProductReview.objects.filter(product=self.product, customer=self.user).exists())

        return_response = self.client.post(
            f"/api/orders/{order.id}/returns/",
            {"order_item": item.id, "reason": "Changed my mind"},
            format="json",
        )
        self.assertEqual(return_response.status_code, 201)
        self.assertEqual(ReturnRequest.objects.count(), 1)
        customer_orders = self.client.get("/api/orders/")
        returned_item = customer_orders.data[0]["items"][0]
        self.assertFalse(returned_item["can_request_return"])
        self.assertEqual(returned_item["return_status"], "Requested")

    def test_return_window_closes_seven_days_after_delivery(self):
        order = Order.objects.create(
            customer=self.user,
            customer_name=self.user.first_name,
            customer_email=self.user.email,
            total=Decimal("1200.00"),
            subtotal=Decimal("1200.00"),
            payment_status="paid",
            fulfillment_status="delivered",
            delivered_at=timezone.now() - timedelta(days=8),
        )
        item = OrderItem.objects.create(
            order=order, product=self.product, quantity=1, unit_price=Decimal("1200.00")
        )
        response = self.client.post(
            f"/api/orders/{order.id}/returns/",
            {"order_item": item.id, "reason": "Changed my mind"},
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertEqual(ReturnRequest.objects.count(), 0)

    def test_checkout_requires_sign_in(self):
        self.client.force_authenticate(user=None)
        response = self.client.post(
            "/api/checkout/",
            {"items": [{"product_id": self.product.id, "quantity": 1}]},
            format="json",
        )
        self.assertEqual(response.status_code, 401)

    def test_product_search_matches_name_sku_description_and_category(self):
        pendant = Product.objects.create(
            category=self.category,
            name="Moon pendant",
            sku="PENDANT-001",
            description="A delicate everyday necklace",
            net_weight_grams=Decimal("3.00"),
            stock_quantity=2,
            manual_price=Decimal("900.00"),
        )

        for term in ("moon", "PENDANT-001", "delicate", "Rings"):
            with self.subTest(term=term):
                response = self.client.get("/api/products/", {"search": term})
                self.assertEqual(response.status_code, 200)
                self.assertEqual(
                    {item["id"] for item in response.data},
                    {self.product.id, pendant.id} if term == "Rings" else {pendant.id},
                )

        category_response = self.client.get(
            "/api/products/", {"category": self.category.slug}
        )
        self.assertEqual(category_response.status_code, 200)
        self.assertEqual(
            {item["id"] for item in category_response.data},
            {self.product.id, pendant.id},
        )

    def test_product_response_includes_optional_3d_model_url(self):
        response = self.client.get("/api/products/")
        self.assertEqual(response.status_code, 200)
        product = next(item for item in response.data if item["id"] == self.product.id)
        self.assertIsNone(product["model_3d"])
