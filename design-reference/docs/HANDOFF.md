# Developer Handoff Notes

## For the next agent (VS Code / Cursor / Claude Code)

### What this is
A **static HTML prototype** of the Shiva Ganesh Karpuram website — 7 pages, fully styled, mobile-responsive, with real product images.

### Status
✅ Design finalized
✅ All 7 pages coded
✅ Real product images embedded
✅ Responsive breakpoints done
✅ Animations working

### Your mission
Convert this to the **production stack**:
- **Frontend:** React + TypeScript + Vite
- **Backend:** Java Spring Boot
- **Database:** MongoDB
- **Cache:** Redis

### Priorities
1. **Keep the exact visual design** — don't restyle, just port to components
2. **Component-per-section** approach (see README.md)
3. **Use CSS modules or Tailwind** — translate the current CSS cleanly
4. **Preserve animations** — the `.rv` fade-up on scroll and jar float
5. **Wire up state** — cart badge, add to cart, product filtering

### Known TODOs
- [ ] Cart state management (currently hardcoded)
- [ ] Add to cart functionality (currently just a visual confirmation)
- [ ] Product filter tabs on products.html (needs backend)
- [ ] Checkout flow
- [ ] User authentication
- [ ] Search functionality (nav has search icon but no logic)
- [ ] Contact form backend (currently shows alert)
- [ ] More product variants (currently 6 products shown)

### Deployment target
Follow the standing rule: each client on their own VPS. For this client:
- Isolated VPS
- Own domain
- Own database instance
- No shared infrastructure

### Attribution
Footer already includes "Built by DTAO" — keep this on the production site.
