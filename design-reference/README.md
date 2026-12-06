# Shiva Ganesh Karpuram — Website

Clean HTML/CSS/JS static website for **Shiva Ganesh Karpuram** — a premium camphor brand.

**Tagline:** Pure · Divine · Natural

---

## Project Structure

```
shiva-ganesh-project/
├── index.html                  # Home page (hero, trust, categories, promise, products)
├── pages/
│   ├── products.html           # Shop all products (6 product cards)
│   ├── about.html              # Our story
│   ├── why-camphor.html        # Benefits of camphor (6 benefit cards)
│   ├── contact.html            # Contact info + contact form
│   ├── product-detail.html     # Sample product detail page
│   └── cart.html               # Shopping cart page
├── assets/
│   ├── css/
│   │   └── styles.css          # All styles (shared across pages)
│   ├── js/
│   │   └── main.js             # Animations + interactions
│   └── images/
│       ├── hero.jpg            # Hero composition (3 jars together)
│       ├── jar-green.jpg       # Pure Camphor (green label)
│       ├── jar-maroon.jpg      # Camphor Tablets (maroon label)
│       └── jar-gold.jpg        # Camphor Flakes (gold label)
└── _sections/                  # Reusable HTML sections (for refactoring)
    ├── announcement.html       # Scrolling announcement bar
    ├── navbar.html             # Main navigation
    ├── hero.html               # Hero section
    ├── trust.html              # Trust strip
    ├── categories.html         # 3 category cards
    ├── promise.html            # Dark green promise band
    ├── products-grid.html      # 6-card product grid
    └── footer.html             # Footer
```

---

## Pages

| Page | Path | Purpose |
|------|------|---------|
| Home | `index.html` | Landing page with hero + all key sections |
| Shop All | `pages/products.html` | Full product catalog |
| Our Story | `pages/about.html` | Brand story |
| Why Camphor? | `pages/why-camphor.html` | Benefits of using camphor |
| Contact | `pages/contact.html` | Contact details + form |
| Product Detail | `pages/product-detail.html` | Sample product page (size selector, qty, add to cart) |
| Cart | `pages/cart.html` | Shopping cart with order summary |

---

## Design Tokens (CSS Variables)

```css
:root {
  --pg:   #F5F0E6;   /* Page background (cream) */
  --card: #EDE8DC;   /* Card background */
  --g:    #1B4D2E;   /* Primary green */
  --g2:   #2a6e43;   /* Hover green */
  --gd:   #2C3A2A;   /* Dark green (announcement bar) */
  --au:   #C9A84C;   /* Gold accent */
  --mn:   #8B1A1A;   /* Maroon (sale tags, badges) */
  --ch:   #1a1a1a;   /* Charcoal text */
  --gr:   #6B6B6B;   /* Gray text */
}
```

## Fonts

- **Headings:** `Cormorant Garamond` (italic for titles)
- **Body:** `DM Sans`

Both loaded from Google Fonts.

---

## Tech Stack (Current)

- Pure HTML5
- Vanilla CSS3 (no frameworks)
- Vanilla JavaScript
- Google Fonts
- No build step required

---

## How to Run Locally

### Option 1: Open directly
Just double-click `index.html` to open in browser.

### Option 2: Local server (recommended)
```bash
# Python 3
python3 -m http.server 8080

# Node.js
npx serve .

# PHP
php -S localhost:8080
```
Then open http://localhost:8080

---

## Next Steps (Recommended Stack Conversion)

This static HTML is ready to convert to:

### Frontend: React + TypeScript
```
src/
├── components/
│   ├── Announcement.tsx
│   ├── Navbar.tsx
│   ├── Hero.tsx
│   ├── Trust.tsx
│   ├── Categories.tsx
│   ├── Promise.tsx
│   ├── ProductGrid.tsx
│   └── Footer.tsx
├── pages/
│   ├── Home.tsx
│   ├── Products.tsx
│   ├── About.tsx
│   ├── WhyCamphor.tsx
│   ├── Contact.tsx
│   ├── ProductDetail.tsx
│   └── Cart.tsx
└── styles/
    └── theme.ts    (design tokens)
```

Each `_sections/*.html` file maps cleanly to a React component.

### Backend: Java Spring Boot
Entities needed:
- `Product` (id, name, variant, weightGrams, priceInr, originalPriceInr, imageUrl, category, isBestseller, isFeatured)
- `Category` (id, name, description, imageUrl)
- `CartItem` (id, userId, productId, quantity)
- `Order` (id, userId, items, total, status, shippingAddress)
- `User` (id, email, name, phone, address)
- `Review` (id, productId, userId, rating, comment)

REST endpoints:
- `GET /api/products` — list all
- `GET /api/products/{id}` — detail
- `GET /api/categories`
- `POST /api/cart/add`
- `GET /api/cart`
- `POST /api/orders`

### Database: MongoDB
### Cache: Redis

---

## Notes for the Dev Agent

1. **All styles are in one file** — `assets/css/styles.css` — ~10KB, well-organized with comments
2. **Images are compressed JPEGs** — already optimized for web (~30-95KB each)
3. **No external dependencies** except Google Fonts
4. **Animations** use CSS transforms and the IntersectionObserver API (with a 300ms fallback)
5. **Mobile-first responsive** — breakpoints at 900px and 600px
6. **Navigation** — all pages share the same navbar; active link changes per page
7. **Cart badge** — in navbar shows item count (currently hardcoded to 0, needs state management)

## Built by

**Maheswar Reddy Kuraparthi** — [DTAO Official](https://dtaoofficial.com)
