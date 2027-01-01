import React, { useEffect, useMemo, useRef, useState } from "react";
import "./App.css";
import Product3DViewer from "./Product3DViewer";
import {
  applyPromoCode,
  checkout,
  downloadInvoice,
  getCategories,
  getOffers,
  getOrders,
  getProducts,
  getReviews,
  getSections,
  login,
  logout,
  mediaUrl,
  register,
  requestReturn,
  submitReview,
} from "./api";

const PRODUCTS_PER_PAGE = 12;

function getCurrentPage() {
  const path = window.location.pathname;
  return ["/shop", "/saved", "/bag", "/account", "/signup"].includes(path)
    ? path.slice(1)
    : "home";
}

const PAGE_METADATA = {
  home: {
    title: "RIYA SILVER JEWELS | Timeless Silver for Every Story",
    description: "Discover the RIYA SILVER JEWELS demo edit: everyday silver pieces, meaningful gifts, and modern classics for every story.",
    indexable: true,
  },
  shop: {
    title: "Shop Silver Jewellery | RIYA SILVER JEWELS",
    description: "Explore the RIYA SILVER JEWELS demo catalogue of silver rings, necklaces, earrings, bracelets, anklets, and pendants.",
    indexable: true,
  },
  account: {
    title: "Sign In | RIYA SILVER JEWELS",
    description: "Sign in to the RIYA SILVER JEWELS demo storefront to check out and follow your orders.",
    indexable: false,
  },
  signup: {
    title: "Create an Account | RIYA SILVER JEWELS",
    description: "Create an account on the RIYA SILVER JEWELS demo storefront to check out and follow orders.",
    indexable: false,
  },
  bag: {
    title: "Shopping Bag | RIYA SILVER JEWELS",
    description: "Review the silver jewellery in your RIYA SILVER JEWELS demo shopping bag.",
    indexable: false,
  },
  saved: {
    title: "Saved Pieces | RIYA SILVER JEWELS",
    description: "View the jewellery pieces saved in this RIYA SILVER JEWELS demo storefront.",
    indexable: false,
  },
};

function Money({ value }) {
  return <span>₹{Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}</span>;
}

function getStoredValue(key, fallback) {
  try {
    const stored = localStorage.getItem(key);
    return stored ? JSON.parse(stored) : fallback;
  } catch {
    localStorage.removeItem(key);
    return fallback;
  }
}

function getErrorMessage(data, fallback) {
  if (!data) return fallback;
  if (typeof data === "string") return data;
  const firstValue = Object.values(data)[0];
  if (Array.isArray(firstValue)) return String(firstValue[0]);
  if (typeof firstValue === "string") return firstValue;
  return data.detail || data.error || fallback;
}

function App() {
  const [currentPage, setCurrentPage] = useState(getCurrentPage);
  const isShopPage = currentPage === "shop";
  const isSavedPage = currentPage === "saved";
  const isBagPage = currentPage === "bag";
  const [categories, setCategories] = useState([]);
  const [activeCategory, setActiveCategory] = useState("");
  const [products, setProducts] = useState([]);
  const [knownProducts, setKnownProducts] = useState({});
  const [productsLoading, setProductsLoading] = useState(true);
  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sortOption, setSortOption] = useState("featured");
  const [catalogPage, setCatalogPage] = useState(1);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [announcementVisible, setAnnouncementVisible] = useState(true);
  const [sections, setSections] = useState([]);
  const [offers, setOffers] = useState([]);
  const [cart, setCart] = useState(() => {
    const stored = getStoredValue("jiya-cart", {});
    return stored && typeof stored === "object" && !Array.isArray(stored) ? stored : {};
  });
  const [wishlist, setWishlist] = useState(
    () => {
      const stored = getStoredValue("jiya-wishlist", []);
      return new Set(Array.isArray(stored) ? stored : []);
    }
  );
  const [user, setUser] = useState(() => {
    const savedUser = localStorage.getItem("jiya-user");
    return savedUser ? JSON.parse(savedUser) : null;
  });
  const [authMode, setAuthMode] = useState(() => (
    getCurrentPage() === "signup" ? "register" : "login"
  ));
  const [authName, setAuthName] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authMessage, setAuthMessage] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [promoCode, setPromoCode] = useState("");
  const [promoMessage, setPromoMessage] = useState("");
  const [discountAmount, setDiscountAmount] = useState(0);
  const [notice, setNotice] = useState("");
  const [orderResult, setOrderResult] = useState(null);
  const [orders, setOrders] = useState([]);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [galleryMode, setGalleryMode] = useState("photos");
  const galleryTouchStartXRef = useRef(null);
  const closeProductButtonRef = useRef(null);
  const productTriggerRef = useRef(null);
  const [galleryIndex, setGalleryIndex] = useState(0);
  const [reviews, setReviews] = useState([]);
  const [reviewRating, setReviewRating] = useState("5");
  const [reviewComment, setReviewComment] = useState("");
  const [reviewMessage, setReviewMessage] = useState("");
  const [returnItem, setReturnItem] = useState(null);
  const [returnReason, setReturnReason] = useState("");
  const [returnMessage, setReturnMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    Promise.all([getCategories(), getSections(), getOffers()])
      .then(([categoryData, sectionData, offerData]) => {
        setCategories(categoryData);
        setSections(sectionData);
        setOffers(offerData);
      })
      .catch(() => setLoadError("We couldn't load the shop. Please refresh to try again."));
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      const page = getCurrentPage();
      setCurrentPage(page);
      if (page === "account") setAuthMode("login");
      if (page === "signup") setAuthMode("register");
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    const metadata = PAGE_METADATA[currentPage] || PAGE_METADATA.home;
    const canonicalUrl = `${window.location.origin}${window.location.pathname}`;
    document.title = metadata.title;

    const updateMeta = (selector, attribute, value, tagName, identityAttribute, identityValue) => {
      let element = document.head.querySelector(selector);
      if (!element) {
        element = document.createElement(tagName);
        element.setAttribute(identityAttribute, identityValue);
        document.head.appendChild(element);
      }
      element.setAttribute(attribute, value);
    };

    updateMeta('meta[name="description"]', "content", metadata.description, "meta", "name", "description");
    updateMeta('meta[name="robots"]', "content", metadata.indexable ? "index, follow" : "noindex, nofollow", "meta", "name", "robots");
    updateMeta('meta[property="og:title"]', "content", metadata.title, "meta", "property", "og:title");
    updateMeta('meta[property="og:description"]', "content", metadata.description, "meta", "property", "og:description");
    updateMeta('meta[property="og:type"]', "content", "website", "meta", "property", "og:type");
    updateMeta('meta[property="og:url"]', "content", canonicalUrl, "meta", "property", "og:url");
    updateMeta('meta[name="twitter:title"]', "content", metadata.title, "meta", "name", "twitter:title");
    updateMeta('meta[name="twitter:description"]', "content", metadata.description, "meta", "name", "twitter:description");
    updateMeta('meta[name="twitter:card"]', "content", "summary_large_image", "meta", "name", "twitter:card");
    updateMeta('link[rel="canonical"]', "href", canonicalUrl, "link", "rel", "canonical");
  }, [currentPage]);

  useEffect(() => {
    let cancelled = false;
    setProductsLoading(true);
    getProducts(activeCategory, appliedSearch)
      .then((productData) => {
        if (!cancelled) {
          setProducts(productData);
          setKnownProducts((current) => ({
            ...current,
            ...Object.fromEntries(productData.map((product) => [product.id, product])),
          }));
        }
      })
      .catch(() => {
        if (!cancelled) setLoadError("We couldn't load these products. Please try again.");
      })
      .finally(() => {
        if (!cancelled) setProductsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeCategory, appliedSearch]);

  useEffect(() => {
    localStorage.setItem("jiya-cart", JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    localStorage.setItem("jiya-wishlist", JSON.stringify([...wishlist]));
  }, [wishlist]);

  useEffect(() => {
    setCatalogPage(1);
  }, [activeCategory, appliedSearch, favoritesOnly, inStockOnly, maxPrice, minPrice, sortOption]);

  useEffect(() => {
    if (!user) {
      setOrders([]);
      return;
    }
    getOrders()
      .then(({ ok, data }) => {
        if (ok) setOrders(data);
        else setNotice(getErrorMessage(data, "Could not load your orders."));
      })
      .catch(() => setNotice("Could not load your orders."));
  }, [user]);

  const visibleProducts = useMemo(() => {
    const filtered = products.filter((product) => {
      const price = Number(product.final_price);
      return (
        (!minPrice || price >= Number(minPrice)) &&
        (!maxPrice || price <= Number(maxPrice)) &&
        (!inStockOnly || product.stock_quantity > 0) &&
        (!favoritesOnly || wishlist.has(product.id))
      );
    });
    if (sortOption === "price-low") {
      filtered.sort((a, b) => Number(a.final_price) - Number(b.final_price));
    } else if (sortOption === "price-high") {
      filtered.sort((a, b) => Number(b.final_price) - Number(a.final_price));
    } else if (sortOption === "name") {
      filtered.sort((a, b) => a.name.localeCompare(b.name));
    } else if (sortOption === "rating") {
      filtered.sort((a, b) => Number(b.average_rating || 0) - Number(a.average_rating || 0));
    }
    return filtered;
  }, [favoritesOnly, inStockOnly, maxPrice, minPrice, products, sortOption, wishlist]);

  const totalPages = Math.max(1, Math.ceil(visibleProducts.length / PRODUCTS_PER_PAGE));
  const paginatedProducts = visibleProducts.slice(
    (catalogPage - 1) * PRODUCTS_PER_PAGE,
    catalogPage * PRODUCTS_PER_PAGE
  );

  useEffect(() => {
    if (catalogPage > totalPages) setCatalogPage(totalPages);
  }, [catalogPage, totalPages]);

  const savedProducts = Object.values(knownProducts).filter((product) => wishlist.has(product.id));
  const featuredProducts = useMemo(() => {
    const configured = sections.find((section) => section.section_type === "featured_products");
    if (configured?.products?.length) return configured.products.slice(0, 6);

    const picks = [];
    categories.forEach((category) => {
      const product = products.find((item) => item.category === category.id);
      if (product && !picks.some((pick) => pick.id === product.id)) picks.push(product);
    });
    products.forEach((product) => {
      if (picks.length < 6 && !picks.some((pick) => pick.id === product.id)) picks.push(product);
    });
    return picks.slice(0, 6);
  }, [categories, products, sections]);

  const cartItems = Object.entries(cart)
    .map(([id, quantity]) => ({
      product: knownProducts[id],
      quantity,
    }))
    .filter((item) => item.product);
  const subtotal = cartItems.reduce(
    (sum, item) => sum + Number(item.product.final_price) * item.quantity,
    0
  );
  const total = Math.max(subtotal - discountAmount, 0);
  const selectedProductGallery = selectedProduct
    ? (selectedProduct.images || []).map((image) => ({ ...image, isSpin: false }))
    : [];

  const handleGalleryTouchStart = (event) => {
    galleryTouchStartXRef.current = event.touches[0]?.clientX ?? null;
  };

  const handleGalleryTouchEnd = (event) => {
    const startX = galleryTouchStartXRef.current;
    const endX = event.changedTouches[0]?.clientX;
    galleryTouchStartXRef.current = null;
    if (startX === null || startX === undefined || endX === undefined || selectedProductGallery.length < 2) {
      return;
    }
    const distance = endX - startX;
    if (Math.abs(distance) < 40) return;
    setGalleryIndex((index) => (
      (index + (distance < 0 ? 1 : -1) + selectedProductGallery.length)
      % selectedProductGallery.length
    ));
  };

  const updateCart = (productId, change) => {
    setCart((current) => {
      const nextQuantity = (current[productId] || 0) + change;
      if (nextQuantity <= 0) {
        const next = { ...current };
        delete next[productId];
        return next;
      }
      const product = knownProducts[productId];
      if (product && nextQuantity > product.stock_quantity) {
        setNotice(`Only ${product.stock_quantity} of ${product.name} are in stock.`);
        return current;
      }
      return { ...current, [productId]: nextQuantity };
    });
    setDiscountAmount(0);
    setPromoMessage("");
  };

  const toggleWishlist = (productId) => {
    setWishlist((current) => {
      const next = new Set(current);
      if (next.has(productId)) next.delete(productId);
      else next.add(productId);
      return next;
    });
  };

  const handleAuth = async (event) => {
    event.preventDefault();
    setAuthBusy(true);
    setAuthMessage("");
    try {
      const result =
        authMode === "register"
          ? await register(authName, authEmail, authPassword)
          : await login(authEmail, authPassword);
      if (!result.ok) {
        setAuthMessage(getErrorMessage(result.data, "Couldn't sign you in."));
        return;
      }
      localStorage.setItem("jiya-token", result.data.token);
      localStorage.setItem("jiya-user", JSON.stringify(result.data.user));
      setUser(result.data.user);
      setAuthPassword("");
      setAuthMessage("");
      setNotice(`Welcome${result.data.user.full_name ? `, ${result.data.user.full_name}` : ""}.`);
      const next = new URLSearchParams(window.location.search).get("next");
      if (next === "/bag") navigateTo("/bag");
    } catch {
      setAuthMessage("Couldn't connect to the shop. Please try again.");
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    try {
      await logout();
    } finally {
      localStorage.removeItem("jiya-token");
      localStorage.removeItem("jiya-user");
      setUser(null);
      setOrders([]);
      setNotice("You have signed out.");
    }
  };

  const handleApplyPromo = async () => {
    setPromoMessage("");
    setDiscountAmount(0);
    if (!user) {
      setPromoMessage("Sign in to apply a coupon.");
      return;
    }
    if (!promoCode.trim()) {
      setPromoMessage("Enter a coupon code first.");
      return;
    }
    try {
      const { ok, data } = await applyPromoCode(promoCode, subtotal.toFixed(2));
      if (ok) {
        setDiscountAmount(Number(data.discount_amount));
        setPromoMessage(`Coupon applied — you save ₹${data.discount_amount}.`);
      } else {
        setPromoMessage(getErrorMessage(data, "Could not apply this coupon."));
      }
    } catch {
      setPromoMessage("Could not check the coupon. Please try again.");
    }
  };

  const handleCheckout = async () => {
    if (!user) {
      navigateTo("/account?next=/bag");
      return;
    }
    setBusy(true);
    setNotice("");
    try {
      const { ok, data } = await checkout({
        promo_code: promoCode,
        items: cartItems.map(({ product, quantity }) => ({
          product_id: product.id,
          quantity,
        })),
      });
      if (!ok) {
        setNotice(getErrorMessage(data, "Checkout failed."));
        return;
      }
      setOrderResult(data);
      setCart({});
      setDiscountAmount(0);
      setPromoCode("");
      const [latestOrders, latestProducts] = await Promise.all([
        getOrders(),
        getProducts(activeCategory, appliedSearch),
      ]);
      if (latestOrders.ok) setOrders(latestOrders.data);
      setProducts(latestProducts);
      setKnownProducts((current) => ({
        ...current,
        ...Object.fromEntries(latestProducts.map((product) => [product.id, product])),
      }));
      setNotice(
        data.invoice_email_sent
          ? `Order #${data.order_id} placed. Your invoice was emailed to ${user.email}.`
          : `Order #${data.order_id} placed. Download your invoice from My orders.`
      );
    } catch {
      setNotice("Checkout couldn't be completed. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const openProduct = async (product) => {
    productTriggerRef.current = document.activeElement;
    if (!isShopPage) navigateTo("/shop");
    setSelectedProduct(product);
    setGalleryMode("photos");
    setGalleryIndex(0);
    setReviewMessage("");
    try {
      const result = await getReviews(product.slug);
      if (result.ok) setReviews(result.data);
      else setReviews([]);
    } catch {
      setReviews([]);
    }
  };

  useEffect(() => {
    if (!selectedProduct) return undefined;
    const previousOverflow = document.body.style.overflow;
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setSelectedProduct(null);
    };
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", closeOnEscape);
    closeProductButtonRef.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", closeOnEscape);
      if (productTriggerRef.current && document.contains(productTriggerRef.current)) {
        productTriggerRef.current.focus();
      }
    };
  }, [selectedProduct]);

  const handleReview = async (event) => {
    event.preventDefault();
    if (!selectedProduct) return;
    const { ok, data } = await submitReview(selectedProduct.slug, {
      rating: Number(reviewRating),
      comment: reviewComment,
    });
    if (!ok) {
      setReviewMessage(getErrorMessage(data, "Could not post your review."));
      return;
    }
    setReviews((current) => [data, ...current]);
    setReviewComment("");
    setReviewMessage("Thanks for sharing your review.");
  };

  const handleReturn = async (orderId, itemId) => {
    const result = await requestReturn(orderId, itemId, returnReason);
    if (!result.ok) {
      setReturnMessage(getErrorMessage(result.data, "Could not request this return."));
      return;
    }
    setReturnMessage("Your return request has been sent to our team.");
    setReturnItem(null);
    setReturnReason("");
    const latest = await getOrders();
    if (latest.ok) setOrders(latest.data);
  };

  const handleInvoice = async (orderId) => {
    try {
      await downloadInvoice(orderId);
    } catch (error) {
      setNotice(error.message);
    }
  };

  const navigateTo = (path) => {
    const destination = new URL(path, window.location.origin);
    const { hash } = destination;
    window.history.pushState({}, "", destination);
    const page = getCurrentPage();
    setCurrentPage(page);
    if (page === "account") setAuthMode("login");
    if (page === "signup") setAuthMode("register");
    setMobileMenuOpen(false);
    if (hash) {
      setTimeout(() => {
        const target = document.getElementById(hash);
        if (typeof target?.scrollIntoView === "function") target.scrollIntoView({ behavior: "smooth" });
      }, 0);
    } else {
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    }
  };

  return (
    <div className="store">
      {announcementVisible && (
        <div className="announcement">
          <span>Demo offer · Free shipping across India on orders above ₹999</span>
          <button type="button" aria-label="Dismiss announcement" onClick={() => setAnnouncementVisible(false)}>×</button>
        </div>
      )}
      <header className="site-header">
        <a
          className="brand"
          href="/"
          onClick={(event) => { event.preventDefault(); navigateTo("/"); }}
          aria-label="RIYA SILVER JEWELS home"
        >
          <span className="brand-mark">R</span>
          <span>
            <strong>RIYA</strong>
            <small>SILVER JEWELS</small>
          </span>
        </a>
        <nav
          className={`header-nav${mobileMenuOpen ? " is-open" : ""}`}
          id="main-navigation"
          aria-label="Main navigation"
        >
          <a href="/" onClick={(event) => { event.preventDefault(); navigateTo("/"); }}>Home</a>
          <a href="/shop" onClick={(event) => { event.preventDefault(); navigateTo("/shop"); }}>Shop</a>
          <a href="/saved" onClick={(event) => { event.preventDefault(); navigateTo("/saved"); }}>Saved ({wishlist.size})</a>
          <a href="/bag" onClick={(event) => { event.preventDefault(); navigateTo("/bag"); }}>Bag ({cartItems.reduce((count, item) => count + item.quantity, 0)})</a>
          <a href="/#offers" onClick={(event) => { event.preventDefault(); navigateTo("/#offers"); }}>Offers</a>
          {!user && <a href="/signup" onClick={(event) => { event.preventDefault(); navigateTo("/signup"); }}>Create account</a>}
          {user && <a href="/shop#my-orders" onClick={(event) => { event.preventDefault(); navigateTo("/shop#my-orders"); }}>My orders</a>}
        </nav>
        <button
          className="mobile-menu-toggle"
          type="button"
          aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={mobileMenuOpen}
          aria-controls="main-navigation"
          onClick={() => setMobileMenuOpen((open) => !open)}
        >
          {mobileMenuOpen ? "×" : "☰"}
        </button>
        {user ? (
          <div className="signed-in">
            <span>{user.full_name || user.email}</span>
            <button className="text-button" onClick={handleLogout}>Sign out</button>
          </div>
        ) : (
          <a
            className="header-sign-in"
            href="/account"
            onClick={(event) => { event.preventDefault(); navigateTo("/account"); }}
          >
            Sign in
          </a>
        )}
      </header>

      <main id="top">
        {currentPage === "home" ? <section className="hero">
          <div className="hero-content">
            <p className="eyebrow">925 SILVER · MADE TO SHINE</p>
            <h1>Timeless Silver<br />for <em>Every Story.</em></h1>
            <p>Everyday pieces, meaningful gifts, and modern classics crafted for your moments.</p>
            <div className="hero-actions">
              <a
                className="button button-dark"
                href="/shop"
                onClick={(event) => { event.preventDefault(); navigateTo("/shop"); }}
              >
                Shop New Arrivals <span aria-hidden="true">↗</span>
              </a>
              <a
                className="button button-outline"
                href="/shop#collection"
                onClick={(event) => { event.preventDefault(); navigateTo("/shop#collection"); }}
              >
                Explore Best Sellers
              </a>
            </div>
          </div>
          <div className="hero-art" aria-hidden="true">
            <div className="hero-orbit orbit-one" />
            <div className="hero-orbit orbit-two" />
            <div className="hero-silver"><span className="hero-gem" /></div>
            <span className="hero-caption">925<br />STERLING SILVER<br /><small>DEMO SPECIFICATION</small></span>
          </div>
        </section> : isShopPage ? (
          <section className="shop-page-heading">
            <p className="eyebrow">THE RIYA EDIT · DEMO CATALOGUE</p>
            <h1>Find your next keepsake.</h1>
            <p>Explore the demo collection of silver pieces, made for the moments that matter.</p>
          </section>
        ) : isSavedPage ? (
          <section className="shop-page-heading">
            <p className="eyebrow">YOUR FAVORITES</p>
            <h1>Saved pieces.</h1>
            <p>Keep the pieces you love close, and come back to them anytime.</p>
          </section>
        ) : currentPage === "account" || currentPage === "signup" ? (
          <section className="shop-page-heading">
            <p className="eyebrow">YOUR RIYA ACCOUNT</p>
            <h1>{authMode === "register" ? "Create your account." : "Welcome back."}</h1>
            <p>Sign in or create an account to check out and follow your orders.</p>
          </section>
        ) : null}

        <div className="trust-row">
          <span><b aria-hidden="true">✧</b> 925 silver · demo specification</span><i />
          <span><b aria-hidden="true">↗</b> India-wide shipping · demo estimate</span><i />
          <span><b aria-hidden="true">↺</b> Easy returns · placeholder policy</span><i />
          <span><b aria-hidden="true">◇</b> UPI / online · visual placeholder</span>
        </div>

        {notice && <div className="notice" role="status">{notice}<button onClick={() => setNotice("")}>×</button></div>}
        {loadError && <div className="notice notice-error">{loadError}</div>}

        {currentPage === "home" && categories.length > 0 && (
          <section className="home-categories">
            <div className="section-heading">
              <div><p className="eyebrow">A LITTLE SOMETHING FOR EVERY DAY</p><h2>Find your silver story</h2></div>
              <p>Browse demo categories, then find the piece that feels like you.</p>
            </div>
            <div className="category-cards">
              {categories.slice(0, 10).map((category, index) => (
                <button
                  type="button"
                  className={`category-card category-card-${index % 5}`}
                  key={category.id}
                  onClick={() => { setActiveCategory(category.slug); navigateTo("/shop#collection"); }}
                >
                  <span className="category-card-mark" aria-hidden="true">R</span>
                  <span>{category.name}</span>
                  <small>Explore the edit <span aria-hidden="true">↗</span></small>
                </button>
              ))}
            </div>
          </section>
        )}

        {currentPage === "home" && sections.filter((section) => section.section_type === "banner").map((section) => (
          <section className="feature-banner" key={section.id}>
            {section.image && <img src={mediaUrl(section.image)} alt="" />}
            <div><p className="eyebrow">{section.subtitle}</p><h2>{section.title}</h2><p>{section.content}</p></div>
          </section>
        ))}

        {currentPage === "home" && (
          <section className="featured-section collection-section" id="featured">
            <div className="section-heading">
              <div><p className="eyebrow">THE RIYA EDIT · DEMO CATALOGUE</p><h2>Recommended for you</h2></div>
              <p>A few thoughtful favorites to start your discovery.</p>
            </div>
            {productsLoading && <p className="catalog-status" role="status">Finding a few favorites…</p>}
            <div className="product-grid">
              {!productsLoading && featuredProducts.map((product, index) => (
                <article className="product-card" key={product.id}>
                  <button
                    className="product-image"
                    onClick={() => navigateTo("/shop")}
                    aria-label={`View ${product.name} in shop`}
                  >
                    {product.images?.[0]
                      ? <img src={mediaUrl(product.images[0].image)} alt={product.images[0].alt_text || product.name} />
                      : <span className={`placeholder-art art-${index % 4}`}><span>✳</span></span>}
                  </button>
                  <div className="product-details">
                    <p className="product-category">{product.category_name}</p>
                    <h3>{product.name}</h3>
                    <p className="product-rating" aria-label={product.average_rating
                      ? `Demo rating ${Number(product.average_rating).toFixed(1)} from ${product.review_count} reviews`
                      : "No demo reviews yet"}>
                      <span aria-hidden="true">★</span>{" "}
                      {product.average_rating
                        ? `${Number(product.average_rating).toFixed(1)} (${product.review_count})`
                        : "New"}
                      <small>Demo reviews</small>
                    </p>
                    <div className="product-meta">
                      <span className="product-price"><Money value={product.final_price} /></span>
                      <span>{product.net_weight_grams} g</span>
                    </div>
                    <button
                      className="button button-outline"
                      type="button"
                      onClick={() => navigateTo("/shop")}
                    >
                      View in shop
                    </button>
                  </div>
                </article>
              ))}
              {!productsLoading && featuredProducts.length === 0 && (
                <p className="empty-state">Our recommended pieces are on their way. Please check back soon.</p>
              )}
            </div>
            <button className="button button-dark featured-shop-link" type="button" onClick={() => navigateTo("/shop")}>
              Explore all pieces
            </button>
          </section>
        )}

        {isShopPage && <section className="collection-section" id="collection">
          <div className="section-heading">
            <div><p className="eyebrow">THE RIYA EDIT · DEMO CATALOGUE</p><h2>Made for your moments</h2></div>
            <p>Everyday keepsakes, with a little extra meaning.</p>
          </div>
          <form
            className="catalog-search"
            role="search"
            onSubmit={(event) => {
              event.preventDefault();
              setAppliedSearch(searchInput.trim());
              setFavoritesOnly(false);
            }}
          >
            <label className="visually-hidden" htmlFor="catalog-search">Search products</label>
            <input
              id="catalog-search"
              type="search"
              placeholder="Search by name, description, SKU, or category"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
            />
            <button className="button button-dark" type="submit">Search</button>
            {appliedSearch && (
              <button
                className="button button-outline"
                type="button"
                onClick={() => { setSearchInput(""); setAppliedSearch(""); }}
              >
                Clear
              </button>
            )}
          </form>
          <nav className="category-tabs" aria-label="Product categories">
            <button className={!activeCategory ? "selected" : ""} onClick={() => setActiveCategory("")}>All pieces</button>
            {categories.map((category) => (
              <button
                key={category.id}
                className={activeCategory === category.slug ? "selected" : ""}
                onClick={() => setActiveCategory(category.slug)}
              >
                {category.name}
              </button>
            ))}
          </nav>
          <div className="catalog-filters">
            <label>Sort by
              <select value={sortOption} onChange={(event) => setSortOption(event.target.value)}>
                <option value="featured">Featured</option>
                <option value="price-low">Price: low to high</option>
                <option value="price-high">Price: high to low</option>
                <option value="name">Name: A to Z</option>
                <option value="rating">Top rated</option>
              </select>
            </label>
            <label>Min price
              <input type="number" min="0" value={minPrice} onChange={(event) => setMinPrice(event.target.value)} />
            </label>
            <label>Max price
              <input type="number" min="0" value={maxPrice} onChange={(event) => setMaxPrice(event.target.value)} />
            </label>
            <label className="stock-filter"><input type="checkbox" checked={inStockOnly} onChange={(event) => setInStockOnly(event.target.checked)} /> In stock</label>
            <button
              className={`button ${favoritesOnly ? "button-dark" : "button-outline"}`}
              type="button"
              aria-pressed={favoritesOnly}
              onClick={() => setFavoritesOnly((current) => !current)}
            >
              {favoritesOnly ? "Showing saved" : "Saved only"}
            </button>
          </div>
          {productsLoading && <p className="catalog-status" role="status">Loading pieces…</p>}
          <div className="product-grid">
            {!productsLoading && paginatedProducts.map((product, index) => (
              <article className="product-card" key={product.id}>
                <button className="product-image" onClick={() => openProduct(product)} aria-label={`View ${product.name}`}>
                  {product.images?.[0] ? (
                    <img src={mediaUrl(product.images[0].image)} alt={product.images[0].alt_text || product.name} />
                  ) : (
                    <span className={`placeholder-art art-${index % 4}`}><span>✳</span></span>
                  )}
                  {product.spin_images?.length > 1 && <span className="spin-badge">360° view</span>}
                </button>
                <button
                  className={`wishlist-toggle${wishlist.has(product.id) ? " is-saved" : ""}`}
                  type="button"
                  aria-label={`${wishlist.has(product.id) ? "Remove" : "Save"} ${product.name} ${wishlist.has(product.id) ? "from" : "to"} wishlist`}
                  aria-pressed={wishlist.has(product.id)}
                  onClick={() => toggleWishlist(product.id)}
                >
                  {wishlist.has(product.id) ? "♥" : "♡"}
                </button>
                <div className="product-details">
                  <p className="product-category">{product.category_name}</p>
                  <h3>{product.name}</h3>
                  <p className="product-rating" aria-label={product.average_rating
                    ? `Demo rating ${Number(product.average_rating).toFixed(1)} from ${product.review_count} reviews`
                    : "No demo reviews yet"}>
                    <span aria-hidden="true">★</span>{" "}
                    {product.average_rating
                      ? `${Number(product.average_rating).toFixed(1)} (${product.review_count})`
                      : "New"}
                    <small>Demo reviews</small>
                  </p>
                  <div className="product-meta">
                    <span className="product-price"><Money value={product.final_price} /></span>
                    <span>{product.net_weight_grams} g</span>
                  </div>
                  <div className="product-actions">
                    <button className="button button-outline" onClick={() => openProduct(product)}>Details & reviews</button>
                    <button
                      className="button button-dark"
                      disabled={product.stock_quantity < 1}
                      onClick={() => updateCart(product.id, 1)}
                    >
                      {product.stock_quantity
                        ? cart[product.id] ? `In bag: ${cart[product.id]}` : "Add to bag"
                        : "Sold out"}
                    </button>
                  </div>
                </div>
              </article>
            ))}
            {!productsLoading && visibleProducts.length === 0 && (
              <p className="empty-state">
                {favoritesOnly && !wishlist.size
                  ? "Save a piece you love and it will appear here."
                  : appliedSearch || minPrice || maxPrice || inStockOnly || favoritesOnly
                    ? "No pieces match those choices. Try adjusting your search or filters."
                    : "Our next pieces are being prepared. Please check back soon."}
              </p>
            )}
          </div>
          {visibleProducts.length > PRODUCTS_PER_PAGE && (
            <nav className="pagination" aria-label="Product pagination">
              <span>
                Showing {(catalogPage - 1) * PRODUCTS_PER_PAGE + 1}–
                {Math.min(catalogPage * PRODUCTS_PER_PAGE, visibleProducts.length)} of {visibleProducts.length}
              </span>
              <div className="pagination-controls">
                <button
                  type="button"
                  className="button button-outline"
                  aria-label="Previous page"
                  disabled={catalogPage === 1}
                  onClick={() => setCatalogPage((page) => page - 1)}
                >
                  Previous
                </button>
                {Array.from({ length: totalPages }, (_, index) => index + 1).map((page) => (
                  <button
                    type="button"
                    className={`page-number${catalogPage === page ? " selected" : ""}`}
                    aria-label={`Page ${page}`}
                    aria-current={catalogPage === page ? "page" : undefined}
                    key={page}
                    onClick={() => setCatalogPage(page)}
                  >
                    {page}
                  </button>
                ))}
                <button
                  type="button"
                  className="button button-outline"
                  aria-label="Next page"
                  disabled={catalogPage === totalPages}
                  onClick={() => setCatalogPage((page) => page + 1)}
                >
                  Next
                </button>
              </div>
            </nav>
          )}
        </section>}

        {isSavedPage && <section className="saved-section" id="saved-pieces">
          <div className="section-heading">
            <div><p className="eyebrow">KEEP THE ONES YOU LOVE</p><h2>Saved pieces</h2></div>
            <p>Your favorites stay here when you come back.</p>
          </div>
          {savedProducts.length ? (
            <div className="saved-grid">
              {savedProducts.map((product) => (
                <article className="saved-item" key={product.id}>
                  <button className="saved-item-image" onClick={() => openProduct(product)} aria-label={`View ${product.name}`}>
                    {product.images?.[0]
                      ? <img src={mediaUrl(product.images[0].image)} alt={product.images[0].alt_text || product.name} />
                      : <span className="placeholder-art"><span>✳</span></span>}
                  </button>
                  <div><h3>{product.name}</h3><p><Money value={product.final_price} /></p></div>
                  <button className="text-button" type="button" onClick={() => toggleWishlist(product.id)}>Remove</button>
                </article>
              ))}
            </div>
          ) : <p className="empty-state">Tap the heart on a product to save it for later.</p>}
        </section>}

        {isShopPage && selectedProduct && (
          <div
            className="product-modal-backdrop"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setSelectedProduct(null);
            }}
          >
          <section
            className="product-panel product-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="product-modal-title"
          >
            <button
              ref={closeProductButtonRef}
              className="close-panel"
              onClick={() => setSelectedProduct(null)}
              aria-label="Close product details"
            >
              <svg viewBox="0 0 32 32" aria-hidden="true">
                <path d="M16 3 28 12 16 29 4 12 16 3Z" />
                <path d="m12 15 8 7m0-7-8 7" />
              </svg>
            </button>
            <div className="detail-media">
              <div className="gallery-mode-tabs" aria-label="Product image view">
                {selectedProduct.images?.length > 0 && (
                  <button
                    type="button"
                    className={galleryMode === "photos" ? "selected" : ""}
                    aria-pressed={galleryMode === "photos"}
                    onClick={() => { setGalleryMode("photos"); setGalleryIndex(0); }}
                  >
                    Photos
                  </button>
                )}
                <button
                  type="button"
                  className={galleryMode === "360" ? "selected" : ""}
                  aria-pressed={galleryMode === "360"}
                  onClick={() => { setGalleryMode("360"); setGalleryIndex(0); }}
                >
                  360° 3D View
                </button>
              </div>
              {galleryMode === "360" ? (
                <Product3DViewer
                  product={selectedProduct}
                  modelUrl={selectedProduct.model_3d ? mediaUrl(selectedProduct.model_3d) : ""}
                />
              ) : selectedProductGallery.length ? (
                <>
                  <img
                    className="gallery-image"
                    src={mediaUrl(selectedProductGallery[galleryIndex]?.image)}
                    alt={selectedProductGallery[galleryIndex]?.alt_text || selectedProduct.name}
                    draggable="false"
                    onTouchStart={handleGalleryTouchStart}
                    onTouchEnd={handleGalleryTouchEnd}
                    onTouchCancel={() => { galleryTouchStartXRef.current = null; }}
                  />
                  {selectedProductGallery.length > 1 && (
                    <>
                      <div className="gallery-controls">
                        <button
                          type="button"
                          aria-label="Previous product image"
                          onClick={() => setGalleryIndex((galleryIndex + selectedProductGallery.length - 1) % selectedProductGallery.length)}
                        >
                          ‹
                        </button>
                        <span aria-live="polite">{galleryIndex + 1} / {selectedProductGallery.length}</span>
                        <button
                          type="button"
                          aria-label="Next product image"
                          onClick={() => setGalleryIndex((galleryIndex + 1) % selectedProductGallery.length)}
                        >
                          ›
                        </button>
                      </div>
                      <p className="gallery-swipe-hint">Swipe to see more photos</p>
                    </>
                  )}
                </>
              ) : (
                <div className="placeholder-art art-0"><span>✳</span></div>
              )}
            </div>
            <div className="detail-content">
              <p className="eyebrow">{selectedProduct.category_name} · {selectedProduct.net_weight_grams} g</p>
              <h2>{selectedProduct.name}</h2>
              <button
                className={`detail-favorite${wishlist.has(selectedProduct.id) ? " is-saved" : ""}`}
                type="button"
                aria-pressed={wishlist.has(selectedProduct.id)}
                aria-label={`${wishlist.has(selectedProduct.id) ? "Remove" : "Save"} ${selectedProduct.name} ${wishlist.has(selectedProduct.id) ? "from" : "to"} favorites`}
                onClick={() => toggleWishlist(selectedProduct.id)}
              >
                <span aria-hidden="true">{wishlist.has(selectedProduct.id) ? "♥" : "♡"}</span>
                {wishlist.has(selectedProduct.id) ? "Saved to favorites" : "Save to favorites"}
              </button>
              <p>{selectedProduct.description || "A thoughtful piece, crafted in sterling silver."}</p>
              <p className="demo-detail-note">Demo product · price, rating, and availability are placeholders.</p>
              <p className="detail-price"><Money value={selectedProduct.final_price} /></p>
              <dl className="product-specs">
                <div><dt>SKU</dt><dd>{selectedProduct.sku}</dd></div>
                <div><dt>Weight</dt><dd>{selectedProduct.net_weight_grams} g</dd></div>
                <div><dt>Availability</dt><dd>{selectedProduct.stock_quantity > 0 ? `${selectedProduct.stock_quantity} in stock` : "Sold out"}</dd></div>
              </dl>
              <button
                className="button button-dark detail-add-button"
                type="button"
                disabled={selectedProduct.stock_quantity < 1}
                onClick={() => updateCart(selectedProduct.id, 1)}
              >
                {selectedProduct.stock_quantity > 0
                  ? cart[selectedProduct.id] ? `In bag: ${cart[selectedProduct.id]}` : "Add to bag"
                  : "Sold out"}
              </button>
              <p className="rating-summary">
                {selectedProduct.average_rating
                  ? `★ ${Number(selectedProduct.average_rating).toFixed(1)} · ${selectedProduct.review_count} reviews`
                  : "Be the first to review this piece"}
              </p>
              <div className="review-list">
                <h3>Customer reviews</h3>
                {reviews.length ? reviews.map((review) => (
                  <article className="review" key={review.id}>
                    <span>{"★".repeat(review.rating)}{"☆".repeat(5 - review.rating)}</span>
                    <p>{review.comment || "Loved this piece."}</p>
                    <small>{review.customer_name || "Verified customer"}</small>
                  </article>
                )) : <p>No reviews yet.</p>}
              </div>
              {user ? (
                <form className="review-form" onSubmit={handleReview}>
                  <h3>Share your experience</h3>
                  <label>Rating
                    <select value={reviewRating} onChange={(event) => setReviewRating(event.target.value)}>
                      {[5, 4, 3, 2, 1].map((rating) => <option key={rating} value={rating}>{rating} stars</option>)}
                    </select>
                  </label>
                  <textarea value={reviewComment} onChange={(event) => setReviewComment(event.target.value)} placeholder="What did you think?" />
                  <button className="button button-dark" type="submit">Post review</button>
                  {reviewMessage && <p className="form-message">{reviewMessage}</p>}
                </form>
              ) : <p className="muted">Sign in and purchase this piece to leave a verified review.</p>}
            </div>
          </section>
          </div>
        )}

        {currentPage === "home" && <section className="offers-section" id="offers">
          <div className="section-heading">
            <div><p className="eyebrow">A LITTLE SOMETHING EXTRA</p><h2>Offers & updates</h2></div>
            <p>Find a thoughtful offer for a piece you'll treasure.</p>
          </div>
          {offers.length ? (
            <div className="offer-grid">
              {offers.map((offer) => (
                <article className="offer-card" key={offer.id}>
                  {offer.image && <img src={mediaUrl(offer.image)} alt="" />}
                  <div><h3>{offer.title}</h3><p>{offer.description}</p></div>
                </article>
              ))}
            </div>
          ) : <div className="offer-placeholder"><span>✳</span><p>Thoughtful pieces. Special little surprises.</p></div>}
          <p className="coupon-hint">Have a coupon? Apply it in your bag at checkout.</p>
        </section>}

        {(currentPage === "account" || currentPage === "signup") && <section className="account-section" id="account">
          <div className="section-heading">
            <div><p className="eyebrow">YOUR RIYA ACCOUNT</p><h2>{user ? "Welcome back" : authMode === "register" ? "Create your account" : "A little more personal"}</h2></div>
            <p>Sign in to check out, track deliveries, and keep your invoices close.</p>
          </div>
          {!user ? (
            <div className="account-card">
              <div className="account-tabs">
                <button
                  className={authMode === "login" ? "active" : ""}
                  onClick={() => { setAuthMessage(""); navigateTo("/account"); }}
                >
                  Sign in
                </button>
                <button
                  className={authMode === "register" ? "active" : ""}
                  onClick={() => { setAuthMessage(""); navigateTo("/signup"); }}
                >
                  Create account
                </button>
              </div>
              <form onSubmit={handleAuth}>
                {authMode === "register" && (
                  <label>Your name<input required value={authName} onChange={(event) => setAuthName(event.target.value)} autoComplete="name" /></label>
                )}
                <label>Email address<input required type="email" value={authEmail} onChange={(event) => setAuthEmail(event.target.value)} autoComplete="email" /></label>
                <label>Password<input required type="password" minLength="8" value={authPassword} onChange={(event) => setAuthPassword(event.target.value)} autoComplete={authMode === "login" ? "current-password" : "new-password"} /></label>
                {authMessage && <p className="form-message error">{authMessage}</p>}
                <button className="button button-dark" type="submit" disabled={authBusy}>
                  {authBusy ? "Please wait…" : authMode === "login" ? "Sign in" : "Create account"}
                </button>
              </form>
            </div>
          ) : (
            <div className="account-summary">
              <p>Signed in as <strong>{user.email}</strong></p>
              <a className="button button-outline" href="#my-orders">View my orders</a>
              <button className="text-button" onClick={handleLogout}>Sign out</button>
            </div>
          )}
        </section>}

        {isShopPage && user && (
          <section className="orders-section" id="my-orders">
            <div className="section-heading">
              <div><p className="eyebrow">YOUR PURCHASES</p><h2>My orders</h2></div>
              <p>Follow your order from our hands to yours.</p>
            </div>
            {orders.length ? orders.map((order) => (
              <article className="order-card" key={order.id}>
                <div className="order-heading">
                  <div><span>Order #{order.id}</span><small>{new Date(order.created_at).toLocaleDateString()}</small></div>
                  <span className={`status-pill status-${order.fulfillment_status}`}>{order.fulfillment_status_label}</span>
                </div>
                <div className="tracking-summary">
                  <strong>{order.carrier_name || "RIYA delivery demo"}</strong>
                  {order.tracking_number && <span>Tracking: {order.tracking_number}</span>}
                  {order.estimated_delivery && <span>Estimated delivery: {order.estimated_delivery}</span>}
                  {order.tracking_url && <a href={order.tracking_url} target="_blank" rel="noreferrer">Track with carrier ↗</a>}
                </div>
                {order.tracking_updates?.length > 0 && (
                  <ol className="tracking-timeline">
                    {order.tracking_updates.map((update) => (
                      <li key={update.id}><span>{update.status_label}</span><small>{update.details} · {new Date(update.created_at).toLocaleString()}</small></li>
                    ))}
                  </ol>
                )}
                <div className="order-lines">
                  {order.items.map((item) => (
                    <div className="order-line" key={item.id}>
                      <span>{item.product_name} × {item.quantity}</span>
                      <span><Money value={item.line_total} /></span>
                      {item.can_request_return && (
                        <button className="text-button" onClick={() => { setReturnItem({ orderId: order.id, itemId: item.id }); setReturnMessage(""); }}>
                          Request return
                        </button>
                      )}
                      {item.return_status && <span className="return-status">Return: {item.return_status}</span>}
                    </div>
                  ))}
                </div>
                {returnItem?.orderId === order.id && (
                  <div className="return-form">
                    <label>Why are you returning this item?
                      <textarea value={returnReason} onChange={(event) => setReturnReason(event.target.value)} />
                    </label>
                    <button className="button button-dark" disabled={!returnReason.trim()} onClick={() => handleReturn(order.id, returnItem.itemId)}>Submit return request</button>
                    <button className="text-button" onClick={() => setReturnItem(null)}>Cancel</button>
                  </div>
                )}
                {returnMessage && <p className="form-message">{returnMessage}</p>}
                <div className="order-footer">
                  <button className="button button-outline" onClick={() => handleInvoice(order.id)}>Download invoice</button>
                  <strong>Total <Money value={order.total} /></strong>
                </div>
              </article>
            )) : <p className="empty-state">Your orders will appear here once you find something you love.</p>}
          </section>
        )}

        {isBagPage && <section className="cart-section" id="bag">
          <div className="section-heading">
            <div><p className="eyebrow">YOUR SELECTION</p><h2>Your bag <span className="bag-count">{cartItems.reduce((count, item) => count + item.quantity, 0)}</span></h2></div>
            <p>Good things are worth taking home.</p>
          </div>
          <div className="cart-card">
            {cartItems.length ? cartItems.map(({ product, quantity }) => (
              <div className="cart-row" key={product.id}>
                <span>{product.name}<small>{product.net_weight_grams} g</small></span>
                <div className="quantity-control">
                  <button onClick={() => updateCart(product.id, -1)} aria-label={`Remove one ${product.name}`}>−</button>
                  <span>{quantity}</span>
                  <button onClick={() => updateCart(product.id, 1)} aria-label={`Add one ${product.name}`}>+</button>
                </div>
                <strong><Money value={product.final_price * quantity} /></strong>
              </div>
            )) : <p className="empty-state">Your bag is waiting for something lovely.</p>}
            <div className="coupon-row">
              <input aria-label="Coupon code" placeholder="Enter coupon code" value={promoCode} onChange={(event) => setPromoCode(event.target.value)} />
              <button className="button button-outline" onClick={handleApplyPromo}>Apply</button>
            </div>
            {promoMessage && <p className="form-message">{promoMessage}</p>}
            <div className="totals">
              <span>Subtotal</span><span><Money value={subtotal} /></span>
              <span>Discount</span><span>− <Money value={discountAmount} /></span>
              <strong>Total</strong><strong><Money value={total} /></strong>
            </div>
            <button
              className="button button-dark checkout-button"
              disabled={!cartItems.length || (user && busy)}
              onClick={user ? handleCheckout : () => navigateTo("/account?next=/bag")}
            >
              {busy ? "Placing your order…" : user ? "Place order" : "Sign in to check out"}
            </button>
            {orderResult && <p className="order-success">Order #{orderResult.order_id} confirmed — total <Money value={orderResult.total} />.</p>}
            <small className="secure-note">Checkout demonstration · Invoice tools available in your account</small>
          </div>
        </section>}

        {currentPage === "home" && <section className="newsletter">
          <p className="eyebrow">A NOTE FROM RIYA</p>
          <h2>Some things are made to stay.</h2>
          <p>Explore demo silver pieces, chosen to become part of your story.</p>
          <a
            className="button button-light"
            href="/shop"
            onClick={(event) => { event.preventDefault(); navigateTo("/shop"); }}
          >
            Find your piece
          </a>
        </section>}
      </main>

      <footer className="site-footer">
        <a
          className="brand footer-brand"
          href="/"
          onClick={(event) => { event.preventDefault(); navigateTo("/"); }}
        >
          <span className="brand-mark">R</span><span><strong>RIYA</strong><small>SILVER JEWELS</small></span>
        </a>
        <span>Timeless Silver for Every Story</span>
        <span>Demo storefront · riyasilverjewels.com · © {new Date().getFullYear()} RIYA SILVER JEWELS</span>
      </footer>
    </div>
  );
}

export default App;
