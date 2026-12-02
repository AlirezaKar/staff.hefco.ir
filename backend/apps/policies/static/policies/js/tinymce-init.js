// TinyMCE rich-text editor for Django admin textareas marked .tinymce-editor
(function () {
  function init() {
    if (typeof tinymce === "undefined") return;
    tinymce.init({
      selector: "textarea.tinymce-editor",
      plugins:
        "advlist autolink lists link image charmap preview anchor searchreplace visualblocks code fullscreen insertdatetime table wordcount help",
      toolbar:
        "undo redo | blocks fontfamily fontsize | bold italic underline strikethrough | alignleft aligncenter alignright alignjustify | bullist numlist outdent indent | link image table | removeformat code preview fullscreen help",
      menubar: "file edit view insert format tools table help",
      height: 420,
      promotion: false,
      content_style:
        "body { font-family: -apple-system, 'Segoe UI', Roboto, sans-serif; font-size: 14px; line-height: 1.6; } table { border-collapse: collapse; width: 100%; } td, th { border: 1px solid #d1d5db; padding: 6px; } img { max-width: 100%; height: auto; }",
    });
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
