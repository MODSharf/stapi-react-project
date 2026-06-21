import qrcode
import io
import base64
from django.urls import reverse
from django.conf import settings

# Helper function for QR code generation
def generate_qr_code_base64(data):
    qr = qrcode.QRCode(version=1, error_correction=qrcode.constants.ERROR_CORRECT_L, box_size=10, border=4)
    qr.add_data(data)
    qr.make(fit=True)
    img = qr.make_image(fill_color="black", back_color="white")
    buffer = io.BytesIO()
    img.save(buffer, format="PNG")
    return base64.b64encode(buffer.getvalue()).decode()

def format_currency(value):
    """
    Formats a number as a currency with the AED symbol.
    Example: 123.45 -> '1,23.45 د.إ'
    """
    try:
        # Format the number to two decimal places with commas
        formatted_value = f"{value:,.2f}"
        return f"{formatted_value} ج.س."
    except (ValueError, TypeError):
        return str(value)

from .models import ImportantNote

def get_important_notes(name):
    try:
        note = ImportantNote.objects.get(name=name)
        return note.content
    except ImportantNote.DoesNotExist:
        return ""  # Return empty string if not found

def convert_newlines_to_br(text):
    if text:
        return text.replace('\n', '<br>')
    return ""