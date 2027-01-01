import math
from io import BytesIO

from django.core.files.base import ContentFile
from django.core.management.base import BaseCommand
from PIL import Image, ImageDraw, ImageOps

from jewels.models import Category, HomeSection, Product, ProductImage, ProductSpinImage


CATALOG = [
    {
        "name": "Rings",
        "slug": "rings",
        "sku": "RNG",
        "products": [
            ("Moonlit Halo Ring", "A polished silver band with a softly glowing halo stone.", "4.20", "6.00", 12),
            ("Solstice Signet Ring", "A clean, modern signet with a bright silver finish.", "5.60", "5.00", 8),
            ("Petal Twist Ring", "Two slender silver strands meet in a delicate twist.", "3.80", "7.50", 15),
            ("Starlight Stacking Ring", "A slim everyday band dotted with tiny star details.", "2.90", "4.50", 20),
        ],
    },
    {
        "name": "Necklaces",
        "slug": "necklaces",
        "sku": "NCK",
        "products": [
            ("Moonbeam Chain Necklace", "A graceful silver chain with a petite moonstone-inspired charm.", "6.40", "6.00", 10),
            ("Everyday Link Necklace", "A versatile paperclip-link chain made for layering.", "8.20", "5.50", 7),
            ("Celestial Bead Necklace", "Fine silver links finished with a constellation of tiny beads.", "7.10", "7.00", 9),
            ("Dewdrop Pendant Chain", "A fine chain and a single luminous teardrop accent.", "5.80", "6.50", 14),
        ],
    },
    {
        "name": "Earrings",
        "slug": "earrings",
        "sku": "ERG",
        "products": [
            ("Morning Dew Studs", "A pair of bright silver studs with a dew-drop silhouette.", "2.40", "5.00", 18),
            ("Petal Drop Earrings", "Lightweight floral drops with graceful movement.", "4.80", "7.00", 11),
            ("Little Orbit Hoops", "Small polished hoops for a simple everyday look.", "3.60", "5.50", 16),
            ("Starfall Threaders", "Delicate threader earrings with a tiny star accent.", "2.80", "6.50", 10),
        ],
    },
    {
        "name": "Bracelets",
        "slug": "bracelets",
        "sku": "BRC",
        "products": [
            ("Radiant Link Bracelet", "A refined silver-link bracelet with a bright, easy clasp.", "9.20", "6.00", 8),
            ("Tidal Cuff Bracelet", "A softly sculpted open cuff inspired by flowing water.", "11.50", "5.00", 6),
            ("Constellation Chain Bracelet", "A fine chain with small, star-like silver accents.", "6.70", "7.50", 12),
            ("Keepsake Bead Bracelet", "A strand of polished silver beads for everyday wear.", "8.40", "5.50", 9),
        ],
    },
    {
        "name": "Anklets",
        "slug": "anklets",
        "sku": "ANK",
        "products": [
            ("Daisy Chain Anklet", "A fine silver chain with a tiny floral charm.", "5.20", "6.00", 10),
            ("Classic Bead Anklet", "A light-catching row of polished silver beads.", "6.30", "5.00", 13),
            ("Sunburst Charm Anklet", "A delicate anklet finished with a radiant sun charm.", "5.70", "7.00", 8),
            ("Barefoot Breeze Anklet", "A minimal silver chain with a subtle, easy shine.", "4.60", "4.50", 15),
        ],
    },
    {
        "name": "Pendants",
        "slug": "pendants",
        "sku": "PND",
        "products": [
            ("North Star Pendant", "A bright four-point star pendant with a polished edge.", "3.90", "6.00", 12),
            ("Lotus Keepsake Pendant", "A finely detailed lotus-inspired silver keepsake.", "4.70", "7.50", 7),
            ("Little Heart Pendant", "A timeless heart-shaped pendant with a smooth finish.", "3.50", "5.50", 14),
            ("Horizon Teardrop Pendant", "A simple teardrop silhouette with a soft silver shine.", "4.10", "6.50", 9),
        ],
    },
]

BACKGROUNDS = [
    ((250, 246, 239), (232, 224, 212)),
    ((247, 245, 240), (221, 224, 221)),
    ((250, 243, 235), (233, 217, 204)),
    ((245, 246, 244), (218, 222, 220)),
]
ACCENTS = [(188, 151, 105), (164, 146, 127), (180, 126, 133), (127, 151, 148)]


def create_demo_image(category_slug, variant, spin_angle=None):
    size = 800
    top, bottom = BACKGROUNDS[variant % len(BACKGROUNDS)]
    accent = ACCENTS[variant % len(ACCENTS)]
    image = Image.new("RGB", (size, size))
    background_draw = ImageDraw.Draw(image)
    for y in range(size):
        blend = y / (size - 1)
        color = tuple(round(top[i] * (1 - blend) + bottom[i] * blend) for i in range(3))
        background_draw.line((0, y, size, y), fill=color)

    background_draw.ellipse((95, 95, 705, 705), outline=(255, 255, 255), width=3)
    background_draw.ellipse((145, 145, 655, 655), outline=(255, 255, 255), width=2)
    jewelry_layer = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(jewelry_layer)
    silver = (190, 194, 195)
    highlight = (248, 249, 246)
    shade = (116, 121, 123)

    if category_slug in {"rings", "bracelets", "anklets"}:
        bounds = (240, 230, 560, 570) if category_slug == "rings" else (160, 260, 640, 535)
        draw.ellipse(bounds, outline=shade, width=48)
        inner = tuple(value + 9 for value in bounds[:2]) + tuple(value - 9 for value in bounds[2:])
        draw.ellipse(inner, outline=silver, width=34)
        draw.arc(bounds, 195, 285, fill=highlight, width=13)
        draw.arc(bounds, 20, 100, fill=(142, 147, 149), width=10)
        if category_slug == "rings":
            draw.polygon([(400, 208), (430, 238), (400, 268), (370, 238)], fill=accent)
            draw.polygon([(400, 215), (419, 238), (400, 238)], fill=highlight)
        else:
            for x, y in ((256, 333), (544, 333), (256, 468), (544, 468)):
                draw.ellipse((x - 11, y - 11, x + 11, y + 11), fill=accent, outline=highlight, width=4)
    elif category_slug == "earrings":
        for center_x in (310, 490):
            draw.arc((center_x - 35, 185, center_x + 35, 285), 185, 355, fill=shade, width=12)
            draw.arc((center_x - 28, 190, center_x + 28, 280), 185, 355, fill=highlight, width=7)
            draw.line((center_x, 265, center_x, 370), fill=silver, width=11)
            draw.ellipse((center_x - 36, 355, center_x + 36, 430), fill=accent, outline=highlight, width=8)
            draw.polygon([(center_x, 423), (center_x + 30, 470), (center_x, 520), (center_x - 30, 470)], fill=silver)
            draw.line((center_x - 1, 432, center_x - 1, 505), fill=highlight, width=7)
    else:
        draw.arc((190, 155, 610, 700), 200, 340, fill=shade, width=13)
        draw.arc((200, 160, 600, 690), 200, 340, fill=highlight, width=7)
        for x, y in ((250, 270), (285, 226), (335, 195), (400, 180), (465, 195), (515, 226), (550, 270)):
            draw.ellipse((x - 8, y - 8, x + 8, y + 8), fill=silver, outline=highlight, width=3)
        draw.line((400, 275, 400, 410), fill=shade, width=12)
        draw.line((396, 278, 396, 405), fill=highlight, width=5)
        if variant % 3 == 0:
            draw.polygon([(400, 375), (455, 430), (400, 505), (345, 430)], fill=accent, outline=highlight)
            draw.polygon([(400, 380), (438, 430), (400, 430)], fill=(248, 237, 220))
        elif variant % 3 == 1:
            draw.ellipse((355, 390, 445, 480), fill=accent, outline=highlight, width=8)
            draw.ellipse((378, 413, 422, 457), fill=(248, 237, 220))
        else:
            draw.polygon([(400, 385), (455, 430), (400, 490), (345, 430)], fill=accent, outline=highlight)
            draw.line((400, 393, 400, 477), fill=highlight, width=7)

    if spin_angle is not None:
        angle_radians = math.radians(spin_angle)
        horizontal_scale = max(0.16, abs(math.cos(angle_radians)))
        if math.cos(angle_radians) < 0:
            jewelry_layer = ImageOps.mirror(jewelry_layer)
        frame_width = max(1, round(size * horizontal_scale))
        rotated_view = jewelry_layer.resize(
            (frame_width, size),
            Image.Resampling.LANCZOS,
        )
        jewelry_layer = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        jewelry_layer.alpha_composite(rotated_view, ((size - frame_width) // 2, 0))

    image.paste(jewelry_layer, (0, 0), jewelry_layer)
    output = BytesIO()
    image.save(output, format="JPEG", quality=88, optimize=True)
    return output.getvalue()


class Command(BaseCommand):
    help = "Add a small local demo jewelry catalog with original generated illustrations."

    def handle(self, *args, **options):
        created_categories = 0
        created_products = 0
        created_images = 0
        created_spin_images = 0

        for category_data in CATALOG:
            category, created = Category.objects.get_or_create(
                slug=category_data["slug"],
                defaults={"name": category_data["name"], "is_active": True},
            )
            created_categories += int(created)
            for index, (name, description, weight, making, stock) in enumerate(
                category_data["products"], start=1
            ):
                sku = f"{category_data['sku']}-{index:03d}"
                product, created = Product.objects.get_or_create(
                    sku=sku,
                    defaults={
                        "category": category,
                        "name": name,
                        "description": description,
                        "net_weight_grams": weight,
                        "making_charges_percent": making,
                        "stock_quantity": stock,
                        "is_active": True,
                    },
                )
                created_products += int(created)
                for image_number in range(product.images.count(), 3):
                    filename = f"demo-{sku.lower()}-{image_number + 1}.jpg"
                    ProductImage.objects.create(
                        product=product,
                        image=ContentFile(
                            create_demo_image(category_data["slug"], index + image_number),
                            name=filename,
                        ),
                        alt_text=f"Demo view {image_number + 1} of {product.name}",
                        order=image_number,
                    )
                    created_images += 1
                spin_frame_count = 8
                for frame_number in range(product.spin_images.count(), spin_frame_count):
                    filename = f"demo-{sku.lower()}-{frame_number + 1}.jpg"
                    angle = frame_number * 360 / spin_frame_count
                    ProductSpinImage.objects.create(
                        product=product,
                        image=ContentFile(
                            create_demo_image(category_data["slug"], index, spin_angle=angle),
                            name=filename,
                        ),
                        order=frame_number,
                    )
                    created_spin_images += 1

        featured, _ = HomeSection.objects.get_or_create(
            title="Recommended for you",
            section_type="featured_products",
            defaults={
                "subtitle": "A few Jiya favorites",
                "content": "Thoughtful silver pieces, picked to get you started.",
                "order": 0,
                "is_active": True,
            },
        )
        featured.products.set(
            Product.objects.filter(
                sku__in=["RNG-001", "NCK-002", "ERG-003", "BRC-001", "ANK-001", "PND-001"]
            )
        )

        self.stdout.write(
            self.style.SUCCESS(
                f"Demo catalog ready: {created_categories} categories, "
                f"{created_products} products, {created_images} photos, "
                f"{created_spin_images} 360° frames added."
            )
        )
