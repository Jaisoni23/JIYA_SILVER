import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import App from "./App";
import { getCategories, getOffers, getOrders, getProducts, getSections, login, mediaUrl } from "./api";

jest.mock("./api", () => ({
  applyPromoCode: jest.fn(),
  checkout: jest.fn(),
  downloadInvoice: jest.fn(),
  getCategories: jest.fn(),
  getOffers: jest.fn(),
  getOrders: jest.fn(),
  getProducts: jest.fn(),
  getReviews: jest.fn(),
  getSections: jest.fn(),
  login: jest.fn(),
  logout: jest.fn(),
  mediaUrl: jest.fn((url) => url),
  register: jest.fn(),
  requestReturn: jest.fn(),
  submitReview: jest.fn(),
}));

jest.mock("./Product3DViewer", () => {
  const React = require("react");
  function MockProduct3DViewer({ product, modelUrl }) {
    return React.createElement(
      "div",
      {
        "data-testid": "product-3d-viewer",
        "data-model-url": modelUrl,
      },
      product.name
    );
  }
  return { __esModule: true, default: MockProduct3DViewer };
});

beforeEach(() => {
  window.history.replaceState({}, "", "/");
  localStorage.clear();
  getCategories.mockResolvedValue([]);
  getProducts.mockResolvedValue([]);
  getSections.mockResolvedValue([]);
  getOffers.mockResolvedValue([]);
  mediaUrl.mockImplementation((url) => url);
});

test("renders the storefront and loads its catalog", async () => {
  render(<App />);
  await act(async () => { await Promise.resolve(); });
  expect(screen.getByRole("heading", { name: /timeless silver for every story/i })).toBeInTheDocument();
  expect(getProducts).toHaveBeenCalled();
  expect(screen.getByRole("heading", { name: /recommended for you/i })).toBeInTheDocument();
  expect(screen.queryByRole("heading", { name: /made for your moments/i })).not.toBeInTheDocument();
});

test("updates SEO metadata for public and private pages", async () => {
  render(<App />);
  await waitFor(() => {
    expect(document.title).toBe("RIYA SILVER JEWELS | Timeless Silver for Every Story");
  });
  expect(document.querySelector('meta[name="robots"]')).toHaveAttribute("content", "index, follow");
  expect(document.querySelector('link[rel="canonical"]')).toHaveAttribute("href", "http://localhost/");
  expect(document.querySelector('meta[property="og:type"]')).toHaveAttribute("content", "website");
  expect(document.querySelector('meta[name="twitter:card"]')).toHaveAttribute("content", "summary_large_image");

  fireEvent.click(screen.getByRole("link", { name: "Shop" }));
  await waitFor(() => {
    expect(document.title).toBe("Shop Silver Jewellery | RIYA SILVER JEWELS");
  });

  fireEvent.click(screen.getByRole("link", { name: "Sign in" }));
  await waitFor(() => {
    expect(document.title).toBe("Sign In | RIYA SILVER JEWELS");
  });
  expect(document.querySelector('meta[name="robots"]')).toHaveAttribute("content", "noindex, nofollow");
});

test("dismisses the demo shipping announcement", async () => {
  render(<App />);
  await act(async () => { await Promise.resolve(); });
  const announcement = screen.getByText(/demo offer · free shipping across india/i);
  fireEvent.click(screen.getByRole("button", { name: "Dismiss announcement" }));
  expect(announcement).not.toBeInTheDocument();
});

test("shows email registration fields", async () => {
  render(<App />);
  await act(async () => { await Promise.resolve(); });
  fireEvent.click(screen.getByRole("link", { name: "Create account" }));
  expect(window.location.pathname).toBe("/signup");
  expect(screen.getByLabelText(/your name/i)).toBeInTheDocument();
  expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();
  expect(screen.getByLabelText(/password/i)).toBeInTheDocument();
});

test("saves a product and keeps the bag when the storefront is refreshed", async () => {
  const product = {
    id: 8,
    name: "Silver band",
    category: 1,
    category_name: "Rings",
    net_weight_grams: "4.00",
    stock_quantity: 3,
    final_price: "1200.00",
    images: [],
    spin_images: [],
    average_rating: null,
    review_count: 0,
  };
  getProducts.mockResolvedValue([product]);

  const firstRender = render(<App />);
  fireEvent.click(screen.getByRole("link", { name: "Shop" }));
  const saveButton = await screen.findByRole("button", { name: /save silver band to wishlist/i });
  fireEvent.click(saveButton);
  fireEvent.click(screen.getByRole("button", { name: /add to bag/i }));

  expect(JSON.parse(localStorage.getItem("jiya-wishlist"))).toEqual([8]);
  expect(JSON.parse(localStorage.getItem("jiya-cart"))).toEqual({ 8: 1 });
  expect(screen.getByRole("button", { name: "In bag: 1" })).toBeInTheDocument();

  fireEvent.click(screen.getByRole("link", { name: /^Bag/ }));
  expect(screen.getByRole("heading", { name: /your bag 1/i })).toBeInTheDocument();
  expect(screen.queryByRole("heading", { name: "Saved pieces" })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("link", { name: /^Saved/ }));
  expect(screen.getByRole("heading", { name: "Silver band" })).toBeInTheDocument();
  expect(screen.queryByRole("heading", { name: /your bag/i })).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole("link", { name: /^Bag/ }));
  firstRender.unmount();
  render(<App />);
  expect(await screen.findByRole("heading", { name: /your bag 1/i })).toBeInTheDocument();
  expect(screen.getByText("Silver band")).toBeInTheDocument();
});

test("checkout sign-in button opens the account form", async () => {
  const product = {
    id: 8,
    name: "Silver band",
    category: 1,
    category_name: "Rings",
    net_weight_grams: "4.00",
    stock_quantity: 3,
    final_price: "1200.00",
    images: [],
    spin_images: [],
    average_rating: null,
    review_count: 0,
  };
  getProducts.mockResolvedValue([product]);
  render(<App />);

  fireEvent.click(screen.getByRole("link", { name: "Shop" }));
  await screen.findByRole("button", { name: /add to bag/i });
  fireEvent.click(screen.getByRole("button", { name: /add to bag/i }));
  fireEvent.click(screen.getByRole("link", { name: /^Bag/ }));
  fireEvent.click(screen.getByRole("button", { name: /sign in to check out/i }));

  expect(await screen.findByRole("heading", { name: /a little more personal/i })).toBeInTheDocument();
  expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();
  expect(screen.getByLabelText(/password/i)).toBeInTheDocument();
  expect(window.location.pathname).toBe("/account");
  expect(window.location.search).toBe("?next=/bag");
});

test("returns customers to their bag after signing in from checkout", async () => {
  const product = {
    id: 8,
    name: "Silver band",
    category: 1,
    category_name: "Rings",
    net_weight_grams: "4.00",
    stock_quantity: 3,
    final_price: "1200.00",
    images: [],
    spin_images: [],
    average_rating: null,
    review_count: 0,
  };
  getProducts.mockResolvedValue([product]);
  getOrders.mockResolvedValue({ ok: true, data: [] });
  login.mockResolvedValue({
    ok: true,
    data: {
      token: "test-token",
      user: { email: "customer@example.com", full_name: "Customer" },
    },
  });
  render(<App />);

  fireEvent.click(screen.getByRole("link", { name: "Shop" }));
  await screen.findByRole("button", { name: /add to bag/i });
  fireEvent.click(screen.getByRole("button", { name: /add to bag/i }));
  fireEvent.click(screen.getByRole("link", { name: /^Bag/ }));
  fireEvent.click(screen.getByRole("button", { name: /sign in to check out/i }));
  fireEvent.change(screen.getByLabelText(/email address/i), {
    target: { value: "customer@example.com" },
  });
  fireEvent.change(screen.getByLabelText(/password/i), { target: { value: "password123" } });
  fireEvent.submit(screen.getByLabelText(/email address/i).closest("form"));

  expect(await screen.findByRole("button", { name: "Place order" })).toBeInTheDocument();
  expect(window.location.pathname).toBe("/bag");
  expect(screen.getByText("Silver band")).toBeInTheDocument();
});

test("keeps bag items when a catalog search hides them", async () => {
  const product = {
    id: 8,
    name: "Silver band",
    category: 1,
    category_name: "Rings",
    net_weight_grams: "4.00",
    stock_quantity: 3,
    final_price: "1200.00",
    images: [],
    spin_images: [],
    average_rating: null,
    review_count: 0,
  };
  getProducts.mockImplementation((_category, search) => Promise.resolve(search ? [] : [product]));
  render(<App />);

  fireEvent.click(screen.getByRole("link", { name: "Shop" }));
  await screen.findByRole("button", { name: /add to bag/i });
  fireEvent.click(screen.getByRole("button", { name: /add to bag/i }));
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "not in catalog" } });
  fireEvent.click(screen.getByRole("button", { name: "Search" }));

  await waitFor(() => expect(getProducts).toHaveBeenLastCalledWith("", "not in catalog"));
  await waitFor(() =>
    expect(screen.queryByRole("button", { name: /view silver band/i })).not.toBeInTheDocument()
  );
  expect(JSON.parse(localStorage.getItem("jiya-cart"))).toEqual({ 8: 1 });
  fireEvent.click(screen.getByRole("link", { name: /^Bag/ }));
  expect(screen.getByText("Silver band")).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: /your bag 1/i })).toBeInTheDocument();
});

test("keeps the home page to six recommendations and shows the full catalog in the shop", async () => {
  const products = Array.from({ length: 7 }, (_, index) => ({
    id: index + 1,
    name: `Recommended item ${index + 1}`,
    category: 1,
    category_name: "Silver",
    net_weight_grams: "4.00",
    stock_quantity: 3,
    final_price: "1200.00",
    images: [],
    spin_images: [],
    average_rating: null,
    review_count: 0,
  }));
  getProducts.mockResolvedValue(products);
  getSections.mockResolvedValue([
    { id: 1, section_type: "featured_products", products: products.slice(0, 6) },
  ]);
  render(<App />);

  await waitFor(() => {
    expect(screen.getAllByRole("button", { name: /view recommended item .* in shop/i })).toHaveLength(6);
  });
  expect(screen.queryByText("Recommended item 7")).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole("link", { name: "Shop" }));
  expect(await screen.findByText("Recommended item 7")).toBeInTheDocument();
});

test("opens product details in a dismissible dialog", async () => {
  const product = {
    id: 8,
    name: "Silver band",
    sku: "RING-008",
    category: 1,
    category_name: "Rings",
    description: "A polished sterling silver band.",
    net_weight_grams: "4.00",
    stock_quantity: 3,
    final_price: "1200.00",
    images: [],
    spin_images: [],
    average_rating: null,
    review_count: 0,
  };
  getProducts.mockResolvedValue([product]);
  render(<App />);
  fireEvent.click(screen.getByRole("link", { name: "Shop" }));
  await screen.findByRole("button", { name: /details & reviews/i });
  fireEvent.click(screen.getByRole("button", { name: /details & reviews/i }));

  const dialog = await screen.findByRole("dialog");
  expect(within(dialog).getByRole("heading", { name: "Silver band" })).toBeInTheDocument();
  expect(within(dialog).getByText("RING-008")).toBeInTheDocument();
  expect(within(dialog).getByText("A polished sterling silver band.")).toBeInTheDocument();

  const favoriteButton = within(dialog).getByRole("button", {
    name: "Save Silver band to favorites",
  });
  fireEvent.click(favoriteButton);
  expect(within(dialog).getByRole("button", {
    name: "Remove Silver band from favorites",
  })).toHaveAttribute("aria-pressed", "true");
  expect(JSON.parse(localStorage.getItem("jiya-wishlist"))).toEqual([8]);

  fireEvent.click(within(dialog).getByRole("button", {
    name: "Remove Silver band from favorites",
  }));
  expect(JSON.parse(localStorage.getItem("jiya-wishlist"))).toEqual([]);

  fireEvent.click(within(dialog).getByRole("button", { name: "Close product details" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test("swipes between product images in the detail dialog", async () => {
  const product = {
    id: 8,
    name: "Silver band",
    sku: "RING-008",
    category: 1,
    category_name: "Rings",
    description: "A polished sterling silver band.",
    net_weight_grams: "4.00",
    stock_quantity: 3,
    final_price: "1200.00",
    images: [
      { id: 1, image: "/media/front.jpg", alt_text: "Silver band front" },
      { id: 2, image: "/media/side.jpg", alt_text: "Silver band side" },
      { id: 3, image: "/media/detail.jpg", alt_text: "Silver band detail" },
    ],
    spin_images: [],
    average_rating: null,
    review_count: 0,
  };
  getProducts.mockResolvedValue([product]);
  render(<App />);
  fireEvent.click(screen.getByRole("link", { name: "Shop" }));
  await screen.findByRole("button", { name: /details & reviews/i });
  fireEvent.click(screen.getByRole("button", { name: /details & reviews/i }));

  const dialog = await screen.findByRole("dialog");
  const image = within(dialog).getByRole("img", { name: "Silver band front" });
  expect(within(dialog).getByText("1 / 3")).toBeInTheDocument();

  fireEvent.touchStart(image, { touches: [{ identifier: 1, clientX: 240, clientY: 100 }] });
  fireEvent.touchEnd(image, { changedTouches: [{ identifier: 1, clientX: 150, clientY: 100 }] });

  expect(await within(dialog).findByRole("img", { name: "Silver band side" })).toBeInTheDocument();
  expect(within(dialog).getByText("2 / 3")).toBeInTheDocument();
});

test("opens an interactive 3D preview from product details", async () => {
  const product = {
    id: 8,
    name: "Silver band",
    sku: "RING-008",
    category: 1,
    category_name: "Rings",
    description: "A polished sterling silver band.",
    net_weight_grams: "4.00",
    stock_quantity: 3,
    final_price: "1200.00",
    images: [{ id: 1, image: "/media/front.jpg", alt_text: "Silver band front" }],
    model_3d: "/media/models/ring.glb",
    spin_images: [],
    average_rating: null,
    review_count: 0,
  };
  getProducts.mockResolvedValue([product]);
  render(<App />);
  fireEvent.click(screen.getByRole("link", { name: "Shop" }));
  await screen.findByRole("button", { name: /details & reviews/i });
  fireEvent.click(screen.getByRole("button", { name: /details & reviews/i }));

  const dialog = await screen.findByRole("dialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "360° 3D View" }));
  expect(within(dialog).getByTestId("product-3d-viewer")).toHaveTextContent("Silver band");
  expect(within(dialog).getByTestId("product-3d-viewer")).toHaveAttribute(
    "data-model-url",
    "/media/models/ring.glb"
  );
});

test("shows 12 catalog items per page and paginates the remaining products", async () => {
  const products = Array.from({ length: 25 }, (_, index) => ({
    id: index + 1,
    name: `Catalog item ${index + 1}`,
    category: 1,
    category_name: "Silver",
    net_weight_grams: "4.00",
    stock_quantity: 3,
    final_price: "1200.00",
    images: [],
    spin_images: [],
    average_rating: null,
    review_count: 0,
  }));
  getProducts.mockResolvedValue(products);
  render(<App />);
  fireEvent.click(screen.getByRole("link", { name: "Shop" }));

  await screen.findByText("Catalog item 12");
  expect(screen.queryByText("Catalog item 13")).not.toBeInTheDocument();
  expect(screen.getByText("Showing 1–12 of 25")).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Next page" }));
  expect(await screen.findByText("Catalog item 13")).toBeInTheDocument();
  expect(screen.queryByText("Catalog item 1")).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Page 3" }));
  expect(await screen.findByText("Catalog item 25")).toBeInTheDocument();
  expect(screen.getByText("Showing 25–25 of 25")).toBeInTheDocument();
});
