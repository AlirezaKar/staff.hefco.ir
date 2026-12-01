from django.contrib.admin.sites import site
from django.test import RequestFactory, SimpleTestCase, TestCase

from apps.accounts.models import User
from apps.policies.admin import CompanyPolicyAdmin, TinyMCETextarea
from apps.policies.models import CompanyPolicy
from apps.policies.serializers import sanitize_html


class PolicySanitizerTests(SimpleTestCase):
    def test_preserves_safe_formatting_and_removes_unsafe_markup(self):
        source = (
            '<p style="text-align: center; font-size: 16pt; background-image: url(javascript:alert(1))" '
            'onclick="alert(1)">Safe <strong>text</strong></p>'
            '<script>alert(1)</script>'
            '<table><tbody><tr><td>Cell</td></tr></tbody></table>'
            '<img src="https://example.com/image.png" onerror="alert(1)" width="240">'
            '<img src="data:text/html,unsafe">'
        )
        cleaned = sanitize_html(source)
        self.assertIn('style="text-align: center; font-size: 16pt"', cleaned)
        self.assertIn("<table><tbody><tr><td>Cell</td></tr></tbody></table>", cleaned)
        self.assertIn('<img src="https://example.com/image.png" width="240">', cleaned)
        self.assertNotIn("javascript:", cleaned)
        self.assertNotIn("data:text/html", cleaned)
        self.assertNotIn("onclick", cleaned)
        self.assertNotIn("onerror", cleaned)
        self.assertNotIn("<script", cleaned)


class PolicyAdminEditorTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_superuser("policy-admin", "admin@example.com", "demo1234")
        self.request = RequestFactory().get("/admin/policies/companypolicy/add/")
        self.request.user = self.user
        self.model_admin = site._registry[CompanyPolicy]

    def test_admin_content_field_uses_tinymce_and_saves_sanitized_html(self):
        form = self.model_admin.get_form(self.request)
        self.assertIsInstance(form.base_fields["content"].widget, TinyMCETextarea)
        self.assertIn("tinymce-editor", form.base_fields["content"].widget.attrs["class"])

        policy = CompanyPolicy(title="Safety", content='<p onclick="x">Hello</p><script>x</script>')
        self.model_admin.save_model(self.request, policy, form=None, change=False)
        policy.refresh_from_db()
        self.assertEqual(policy.created_by, self.user)
        self.assertEqual(policy.updated_by, self.user)
        self.assertEqual(policy.version, 1)
        self.assertEqual(policy.content, "<p>Hello</p>")

        policy.content = "<p>Updated</p>"
        self.model_admin.save_model(self.request, policy, form=None, change=True)
        policy.refresh_from_db()
        self.assertEqual(policy.version, 2)
