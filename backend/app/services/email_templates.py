"""Branded HTML + plain-text email bodies. All user-supplied text is HTML-escaped."""
from dataclasses import dataclass
from html import escape

from app.core.config import get_settings
from app.models.order import Order, OrderStatus

GREEN, GOLD, CREAM, CARD, MAROON, GREY = "#1B4D2E", "#C9A84C", "#F5F0E6", "#EDE8DC", "#8B1A1A", "#6B6B6B"


@dataclass
class Mail:
    subject: str
    text: str
    html: str


def inr(n: int) -> str:
    """₹1,23,456 (Indian digit grouping)."""
    s = str(abs(n))
    if len(s) > 3:
        head, tail, parts = s[:-3], s[-3:], []
        while len(head) > 2:
            parts.insert(0, head[-2:])
            head = head[:-2]
        if head:
            parts.insert(0, head)
        s = ",".join(parts + [tail])
    return f"{'-' if n < 0 else ''}₹{s}"


def _site() -> str:
    return get_settings().site_url.rstrip("/")


def _first(name: str) -> str:
    return (name.split() or ["there"])[0]


def _button(url: str, label: str) -> str:
    return (f'<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0"><tr><td style="background:{GREEN};border-radius:4px">'
            f'<a href="{escape(url, quote=True)}" style="display:inline-block;padding:13px 28px;color:#ffffff;font-weight:600;font-size:15px;text-decoration:none">{escape(label)}</a>'
            f'</td></tr></table>')


def _layout(preheader: str, heading: str, body: str) -> str:
    return f"""<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{escape(heading)}</title></head>
<body style="margin:0;padding:0;background:{CREAM};font-family:Arial,Helvetica,sans-serif;color:#1a1a1a">
<span style="display:none;max-height:0;overflow:hidden;opacity:0">{escape(preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:{CREAM}"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%">
<tr><td style="background:{GREEN};padding:22px 28px;border-radius:8px 8px 0 0">
  <div style="color:#ffffff;font-size:17px;font-weight:700;letter-spacing:3px">SHIVA GANESH</div>
  <div style="color:{GOLD};font-size:11px;letter-spacing:5px;margin-top:3px">KARPURAM</div>
</td></tr>
<tr><td style="background:#ffffff;padding:32px 28px;border-radius:0 0 8px 8px;line-height:1.65;font-size:15px">
  <h1 style="margin:0 0 16px;font-family:Georgia,'Times New Roman',serif;font-style:italic;font-size:27px;color:{GREEN};line-height:1.25">{escape(heading)}</h1>
  {body}
</td></tr>
<tr><td align="center" style="padding:20px 12px;color:{GREY};font-size:12px;line-height:1.6">
  Pure · Divine · Natural<br>You are receiving this email because of your Shiva Ganesh Karpuram account or order.
</td></tr>
</table></td></tr></table></body></html>"""


def _p(text: str) -> str:
    return f'<p style="margin:0 0 14px">{text}</p>'


# ── account emails ──────────────────────────────────────────────────
def verification_code(name: str, code: str) -> Mail:
    body = (_p(f"Namaste {escape(_first(name))},")
            + _p("Use this code to verify your email address and finish creating your account:")
            + f'<div style="margin:20px 0;padding:18px;background:{CARD};border-radius:6px;text-align:center;font-size:34px;font-weight:700;letter-spacing:10px;color:{GREEN}">{escape(code)}</div>'
            + _p("The code is valid for <strong>10 minutes</strong>. If you did not create an account, you can safely ignore this email."))
    text = (f"Namaste {_first(name)},\n\nYour Shiva Ganesh Karpuram verification code is: {code}\n\n"
            "It is valid for 10 minutes. If you did not create an account, ignore this email.\n")
    return Mail(f"{code} is your verification code — Shiva Ganesh Karpuram", text,
                _layout(f"Your verification code is {code}", "Verify your email", body))


def welcome(name: str) -> Mail:
    body = (_p(f"Namaste {escape(_first(name))}, and welcome to the family! 🙏")
            + _p("Your account is verified and ready. We craft pure camphor the traditional way — for your daily puja, aarti and a calmer home.")
            + _p("With your account you can order in a few taps, save time at checkout and <strong>track every order</strong> from packing to your doorstep.")
            + _button(f"{_site()}/products", "Start shopping")
            + _p(f'<span style="color:{GREY};font-size:13px">Free shipping on orders above ₹499.</span>'))
    text = (f"Namaste {_first(name)}, welcome to Shiva Ganesh Karpuram!\n\nYour account is verified and ready.\n"
            f"Start shopping: {_site()}/products\n\nFree shipping on orders above Rs.499.\n")
    return Mail("Welcome to Shiva Ganesh Karpuram", text, _layout("Your account is ready", "Welcome to Shiva Ganesh Karpuram", body))


# ── order emails ────────────────────────────────────────────────────
@dataclass(frozen=True)
class Stage:
    subject: str       # "{n}" = order number
    heading: str
    intro: str


STAGES: dict[OrderStatus, Stage] = {
    OrderStatus.PENDING_PAYMENT: Stage("Order placed · {n}", "Thank you for your order!",
                                       "We have received your order and our team will confirm it shortly. We will contact you about payment and delivery."),
    OrderStatus.CONFIRMED: Stage("Order confirmed · {n}", "Your order is confirmed",
                                 "Good news — your order is confirmed and is being prepared."),
    OrderStatus.PACKED: Stage("Order packed · {n}", "Your order is packed",
                              "Your camphor has been carefully packed with devotion and is ready to be handed to the courier."),
    OrderStatus.SHIPPED: Stage("Order shipped · {n}", "Your order is on its way",
                               "Your order has been handed to the courier and is now on its way to you."),
    OrderStatus.OUT_FOR_DELIVERY: Stage("Out for delivery · {n}", "Your order is out for delivery",
                                        "Your order is out for delivery and should reach you today. Please keep your phone nearby."),
    OrderStatus.DELIVERED: Stage("Delivered · {n}", "Your order has been delivered",
                                 "Your order has been delivered. Thank you for choosing Shiva Ganesh Karpuram — we hope it brings purity to your rituals."),
    OrderStatus.CANCELLED: Stage("Order cancelled · {n}", "Your order was cancelled",
                                 "Your order has been cancelled. If you did not ask for this or have any questions, please reply to this email or contact us."),
}


def _order_table(o: Order) -> str:
    rows = "".join(
        f'<tr><td style="padding:8px 0;border-bottom:1px solid #eee">{escape(i.name.title())} <span style="color:{GREY}">· {i.weight_grams}g × {i.quantity}</span></td>'
        f'<td align="right" style="padding:8px 0;border-bottom:1px solid #eee;white-space:nowrap">{inr(i.line_total)}</td></tr>'
        for i in o.items)
    ship = "FREE" if o.shipping_fee == 0 else inr(o.shipping_fee)
    return (f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;margin:6px 0 4px">{rows}'
            f'<tr><td style="padding:8px 0;color:{GREY}">Shipping</td><td align="right" style="padding:8px 0;color:{GREY}">{ship}</td></tr>'
            f'<tr><td style="padding:10px 0;font-weight:700;font-size:16px">Total</td><td align="right" style="padding:10px 0;font-weight:700;font-size:16px;color:{GREEN}">{inr(o.total)}</td></tr></table>')


def _address(o: Order) -> str:
    a = o.shipping_address
    lines = [o.customer.name + " · " + o.customer.phone, a.line1 + (f", {a.line2}" if a.line2 else "")]
    if a.landmark:
        lines.append(a.landmark)
    lines.append(f"{a.city}, {a.state} – {a.pincode}")
    return lines


def order_update(o: Order, status: OrderStatus) -> Mail:
    st = STAGES[status]
    t = o.tracking
    track_url = f"{_site()}/order/{o.order_number}"
    body = _p(f"Namaste {escape(_first(o.customer.name))},") + _p(escape(st.intro))
    text_extra: list[str] = []

    if status == OrderStatus.SHIPPED and (t.courier or t.tracking_number):
        bits = []
        if t.courier:
            bits.append(f"<strong>Courier:</strong> {escape(t.courier)}")
        if t.tracking_number:
            bits.append(f"<strong>Tracking number:</strong> {escape(t.tracking_number)}")
        if t.expected_delivery:
            bits.append(f"<strong>Expected delivery:</strong> {t.expected_delivery:%A, %d %B %Y}")
        if t.tracking_url.startswith(("http://", "https://")):
            bits.append(f'<a href="{escape(t.tracking_url, quote=True)}" style="color:{GREEN};font-weight:600">Track on the courier website →</a>')
        body += f'<div style="margin:16px 0;padding:14px 16px;background:{CARD};border-radius:6px;font-size:14px;line-height:1.9">{"<br>".join(bits)}</div>'
        text_extra = [x for x in (f"Courier: {t.courier}" if t.courier else "", f"Tracking number: {t.tracking_number}" if t.tracking_number else "",
                                  f"Expected delivery: {t.expected_delivery:%A, %d %B %Y}" if t.expected_delivery else "",
                                  f"Courier tracking: {t.tracking_url}" if t.tracking_url else "") if x]

    body += (f'<div style="margin-top:22px;font-size:13px;letter-spacing:1px;color:{MAROON};font-weight:700">ORDER {escape(o.order_number)}</div>'
             + _order_table(o)
             + f'<div style="margin:14px 0 4px;font-size:13px;letter-spacing:1px;color:{GREY};font-weight:700">DELIVERING TO</div>'
             + '<div style="font-size:14px;line-height:1.7">' + "<br>".join(escape(x) for x in _address(o)) + "</div>")
    if status != OrderStatus.CANCELLED:
        body += _button(track_url, "Track your order")

    text = "\n".join([f"Namaste {_first(o.customer.name)},", "", st.intro, "", f"Order {o.order_number}", *text_extra,
                      *(f"- {i.name.title()} {i.weight_grams}g x {i.quantity}: {inr(i.line_total)}" for i in o.items),
                      f"Total: {inr(o.total)}", "", "Delivering to:", *_address(o), "",
                      *([f"Track your order: {track_url}"] if status != OrderStatus.CANCELLED else [])])
    return Mail(st.subject.format(n=o.order_number) + " — Shiva Ganesh Karpuram", text,
                _layout(st.intro[:90], st.heading, body))
