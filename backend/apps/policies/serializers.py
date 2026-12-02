import re
from html.parser import HTMLParser
from urllib.parse import urlsplit

from rest_framework import serializers

from .models import CompanyPolicy

ALLOWED_TAGS = {
    "p", "br", "strong", "b", "em", "i", "u", "s", "h1", "h2", "h3", "h4",
    "ul", "ol", "li", "blockquote", "pre", "code", "a", "hr", "div", "span",
    "figure", "figcaption", "table", "thead", "tbody", "tfoot", "tr", "th", "td", "img",
}
VOID_TAGS = {"br", "hr", "img"}
DROP_TAGS = {"script", "style", "iframe", "object", "svg"}
ALLOWED_ATTRS = {
    "a": {"href", "title"},
    "img": {"src", "alt", "title", "width", "height"},
    "table": {"border", "cellpadding", "cellspacing", "width"},
    "th": {"colspan", "rowspan", "scope", "width"},
    "td": {"colspan", "rowspan", "width"},
}
STYLE_TAGS = {"p", "div", "span", "h1", "h2", "h3", "h4", "table", "th", "td", "img"}


def _safe_url(value):
    value = (value or "").strip()
    if not value:
        return False
    try:
        parsed = urlsplit(value)
    except ValueError:
        return False
    scheme = parsed.scheme.lower()
    if scheme and scheme not in {"http", "https", "mailto", "tel"}:
        return False
    if scheme in {"http", "https"} and not parsed.netloc:
        return False
    return True


def _safe_color(value):
    value = value.strip()
    return bool(
        re.fullmatch(r"#[0-9a-fA-F]{3,8}", value)
        or re.fullmatch(r"(?:rgb|rgba|hsl|hsla)\([\d\s,.%+-]+\)", value, re.IGNORECASE)
        or re.fullmatch(r"[a-zA-Z]{1,20}", value)
    )


def _sanitize_style(value):
    safe = []
    for declaration in (value or "").split(";"):
        if ":" not in declaration:
            continue
        name, raw = declaration.split(":", 1)
        name = name.strip().lower()
        raw = raw.strip()
        if not raw or any(token in raw.lower() for token in ("url(", "expression", "javascript", "@import", "var(")):
            continue
        valid = False
        if name in {"color", "background-color", "border-color"}:
            valid = _safe_color(raw)
        elif name == "font-size":
            valid = bool(re.fullmatch(r"\d+(?:\.\d+)?(?:px|pt|em|rem|%)", raw, re.IGNORECASE))
        elif name == "font-family":
            valid = bool(re.fullmatch(r"[\w\s,\"'-]{1,120}", raw, re.UNICODE))
        elif name == "text-align":
            valid = raw.lower() in {"left", "right", "center", "justify", "start", "end"}
        elif name == "font-weight":
            valid = raw.lower() in {"normal", "bold", "bolder", "lighter"} or raw in {"100", "200", "300", "400", "500", "600", "700", "800", "900"}
        elif name == "font-style":
            valid = raw.lower() in {"normal", "italic", "oblique"}
        elif name in {"width", "height"}:
            valid = bool(re.fullmatch(r"\d+(?:\.\d+)?(?:px|pt|em|rem|%)?", raw, re.IGNORECASE))
        elif name == "border-collapse":
            valid = raw.lower() in {"collapse", "separate"}
        elif name in {"text-decoration", "text-decoration-line"}:
            valid = all(part in {"none", "underline", "overline", "line-through"} for part in raw.lower().split())
        if valid:
            safe.append(f"{name}: {raw}")
    return "; ".join(safe)


class _Sanitizer(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=False)
        self.out = []
        self.drop_depth = 0

    def handle_starttag(self, tag, attrs):
        if tag in DROP_TAGS:
            self.drop_depth += 1
        if self.drop_depth or tag not in ALLOWED_TAGS:
            return
        safe = []
        allowed = ALLOWED_ATTRS.get(tag, set())
        if tag in STYLE_TAGS:
            allowed = allowed | {"style"}
        for key, value in attrs:
            if key not in allowed:
                continue
            if key in {"href", "src"} and not _safe_url(value):
                continue
            if key == "style":
                value = _sanitize_style(value)
                if not value:
                    continue
            if key in {"width", "height", "colspan", "rowspan", "border", "cellpadding", "cellspacing"}:
                if value and not re.fullmatch(r"\d{1,4}%?", value.strip()):
                    continue
            escaped = (value or "").replace("&", "&amp;").replace('"', "&quot;").replace("<", "&lt;")
            safe.append(f' {key}="{escaped}"')
        if tag == "a":
            safe.extend([' target="_blank"', ' rel="noopener noreferrer"'])
        self.out.append(f"<{tag}{''.join(safe)}>")

    def handle_endtag(self, tag):
        if tag in DROP_TAGS and self.drop_depth:
            self.drop_depth -= 1
        elif not self.drop_depth and tag in ALLOWED_TAGS and tag not in VOID_TAGS:
            self.out.append(f"</{tag}>")

    def handle_data(self, data):
        if not self.drop_depth:
            self.out.append(data)

    def handle_entityref(self, name):
        if not self.drop_depth:
            self.out.append(f"&{name};")

    def handle_charref(self, name):
        if not self.drop_depth:
            self.out.append(f"&#{name};")

    def result(self):
        return "".join(self.out)


def sanitize_html(value):
    parser = _Sanitizer()
    parser.feed(value or "")
    parser.close()
    return parser.result()


class CompanyPolicySerializer(serializers.ModelSerializer):
    created_by_name = serializers.SerializerMethodField()
    updated_by_name = serializers.SerializerMethodField()

    def get_created_by_name(self, obj):
        user = obj.created_by
        return (user.get_full_name() or user.username) if user else ""

    def get_updated_by_name(self, obj):
        user = obj.updated_by
        return (user.get_full_name() or user.username) if user else ""

    class Meta:
        model = CompanyPolicy
        fields = (
            "id", "title", "category", "summary", "content", "version", "is_published",
            "created_by", "updated_by", "created_by_name", "updated_by_name", "created_at", "updated_at",
        )
        read_only_fields = ("version", "created_by", "updated_by", "created_at", "updated_at")

    def validate_content(self, value):
        return sanitize_html(value)
