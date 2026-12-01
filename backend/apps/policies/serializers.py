from html.parser import HTMLParser
from rest_framework import serializers
from .models import CompanyPolicy

ALLOWED_TAGS = {"p", "br", "strong", "b", "em", "i", "u", "s", "h1", "h2", "h3", "h4", "ul", "ol", "li", "blockquote", "pre", "code", "a", "hr"}
ALLOWED_ATTRS = {"a": {"href", "target", "rel"}}

class _Sanitizer(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=False)
        self.out = []
        self.drop_depth = 0
    def handle_starttag(self, tag, attrs):
        if tag in {"script", "style", "iframe", "object", "svg"}:
            self.drop_depth += 1
        if self.drop_depth or tag not in ALLOWED_TAGS:
            return
        safe = []
        for key, value in attrs:
            if key not in ALLOWED_ATTRS.get(tag, set()):
                continue
            if key == "href" and value and value.strip().lower().startswith(("javascript:", "data:", "vbscript:")):
                continue
            safe.append(f' {key}="{(value or "").replace("&", "&amp;").replace(chr(34), "&quot;")}"')
        if tag == "a":
            safe.extend([' target="_blank"', ' rel="noopener noreferrer"'])
        self.out.append(f"<{tag}{''.join(safe)}>")
    def handle_endtag(self, tag):
        if tag in {"script", "style", "iframe", "object", "svg"} and self.drop_depth:
            self.drop_depth -= 1
        elif not self.drop_depth and tag in ALLOWED_TAGS and tag not in {"br", "hr"}:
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
    created_by_name = serializers.CharField(source="created_by.full_name", read_only=True, default="")
    updated_by_name = serializers.CharField(source="updated_by.full_name", read_only=True, default="")
    class Meta:
        model = CompanyPolicy
        fields = ("id", "title", "category", "summary", "content", "version", "is_published", "created_by", "updated_by", "created_by_name", "updated_by_name", "created_at", "updated_at")
        read_only_fields = ("version", "created_by", "updated_by", "created_at", "updated_at")
    def validate_content(self, value):
        return sanitize_html(value)
