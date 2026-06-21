from celery import shared_task
from django.template.loader import render_to_string
from django.conf import settings
from weasyprint import HTML, CSS
import os
import base64
import pathlib
from io import BytesIO
from django.core.files.base import ContentFile
from django.urls import reverse
from .models import PaymentReceipt, PrintJob, PhotoSession, Client, User, ImportantNote # Import ImportantNote model
from .utils import get_important_notes, generate_qr_code_base64, format_currency, convert_newlines_to_br
from django.db.models import Q
from datetime import datetime
from decimal import Decimal
import pandas as pd # For Excel/CSV generation
import openpyxl # Required by pandas for Excel

@shared_task
def generate_payment_receipt_pdf_task(receipt_id):
    try:
        receipt = PaymentReceipt.objects.get(id=receipt_id)
        if receipt.receipt_type == 'printing':
            template_name = 'print/printing_receipt_template.html'
        elif receipt.receipt_type == 'photography':
            template_name = 'print/photo_final_receipt_template.html'
        else:
            raise ValueError(f"Unknown receipt type: {receipt.receipt_type}")

        remaining_amount = None
        important_notes_html = ''
        formatted_items = []
        package_details = None
        job_details = None
        discount_amount = Decimal(0)

        if receipt.receipt_type == 'printing' and receipt.printing:
            job_details = receipt.printing
            remaining_amount = job_details.remaining_amount
            discount_amount = job_details.discount_amount
            important_notes = get_important_notes('payment_receipt')
            important_notes_html = convert_newlines_to_br(important_notes)

            # Handle Package Details for PrintJob
            if job_details.package:
                package_details = {
                    'name': job_details.package.name,
                    'price': format_currency(job_details.package.price),
                    'description': job_details.package.description,
                }
            # Handle PrintJob Items (Service Items)
            for item in job_details.items.all():
                item_description = item.service_item.name if item.service_item else (
                    item.custom_description or item.description
                )
                formatted_items.append({
                    'description': item_description,
                    'quantity': item.quantity,
                    'formatted_unit_price': format_currency(item.unit_price),
                    'formatted_total': format_currency(item.unit_price * item.quantity),
                })

        elif receipt.receipt_type == 'photography' and receipt.photography_session:
            job_details = receipt.photography_session
            remaining_amount = job_details.remaining_amount
            discount_amount = job_details.discount_amount
            important_notes = get_important_notes('payment_receipt')
            important_notes_html = convert_newlines_to_br(important_notes)
            
            # Handle Package Details for PhotoSession
            if job_details.package:
                package_details = {
                    'name': job_details.package.name,
                    'price': format_currency(job_details.package.price),
                    'description': job_details.package.description,
                }
            # Handle PhotoSession Items (Service Items)
            for item in job_details.items.all():
                formatted_items.append({
                    'description': item.service.name,
                    'quantity': item.quantity,
                    'formatted_unit_price': format_currency(item.price_at_sale), # Assuming price_at_sale is unit price
                    'formatted_total': format_currency(item.price_at_sale * item.quantity),
                })

        client_name = ""
        if job_details and job_details.client:
            client_name = job_details.client.name


        qr_data = (
            f"Type: إيصال دفع\n"
            f"Receipt No: {receipt.receipt_number}\n"
            f"Client: {client_name}\n"
            f"Paid Amount: {receipt.paid_amount} ج.س.\n"
            f"Date: {receipt.date_issued.strftime('%Y-%m-%d')}"
        )
        qr_code_base64 = generate_qr_code_base64(qr_data)

        logo_data_uri = None
        try:
            logo_path = os.path.join(settings.BASE_DIR, 'print', 'static', 'images', 'logo.png')
            if os.path.exists(logo_path):
                with open(logo_path, "rb") as image_file:
                    encoded_string = base64.b64encode(image_file.read()).decode('utf-8')
                    logo_data_uri = f"data:image/png;base64,{encoded_string}"
        except FileNotFoundError:
            pass # Logo will be missing, but report generation won't fail

        context = {
            'receipt': receipt,
            'company_info': settings.COMPANY_INFO,
            'qr_code_base64': qr_code_base64,
            'logo_data_uri': logo_data_uri,
            'formatted_paid_amount': format_currency(receipt.paid_amount),
            'formatted_remaining_amount': format_currency(remaining_amount) if remaining_amount is not None else None,
            'formatted_total_amount': format_currency(receipt.total_amount),
            'formatted_discount_amount': format_currency(discount_amount),
            'formatted_due_amount': format_currency(receipt.total_amount - discount_amount), # NEW
            'important_notes': important_notes_html,
            'formatted_items': formatted_items,
            'package_details': package_details,
            'job_details': job_details, # The PrintJob or PhotoSession object
        }
        html_string = render_to_string(template_name, context)

        css = CSS(string='''
            @font-face {
                font-family: 'Amiri';
                src: url('file://''' + os.path.join(settings.STATICFILES_DIRS[0], 'font/Amiri-Regular.ttf') + '''');
            }
            @font-face {
                font-family: 'Amiri';
                src: url('file://''' + os.path.join(settings.STATICFILES_DIRS[0], 'font/Amiri-Bold.ttf') + '''');
                font-weight: bold;
            }
        ''')

        return HTML(string=html_string).write_pdf(stylesheets=[css])
    except PaymentReceipt.DoesNotExist:
        return None
    except Exception as e:
        import traceback
        print(f'Error generating PDF for receipt {receipt_id}: {str(e)}')
        print(traceback.format_exc()) # Print full traceback
        return None

@shared_task
def generate_print_invoice_pdf_task(print_job_id):
    try:
        print_job = PrintJob.objects.get(id=print_job_id)
        template_name = 'print/print_invoice_template.html'

        qr_data = f"Invoice No: {print_job.receipt_number}\nClient: {print_job.client.name}"
        qr_code_base64 = generate_qr_code_base64(qr_data)

        logo_data_uri = None
        try:
            logo_path = os.path.join(settings.BASE_DIR, 'print', 'static', 'images', 'logo.png')
            if os.path.exists(logo_path):
                with open(logo_path, "rb") as image_file:
                    encoded_string = base64.b64encode(image_file.read()).decode('utf-8')
                    logo_data_uri = f"data:image/png;base64,{encoded_string}"
        except Exception as e:
            print(f"Error loading logo for print invoice: {e}")

        important_notes = ImportantNote.objects.filter(is_active=True).first()
        important_notes_html = important_notes.content if important_notes else ''

        context = {
            'print_job': print_job,
            'company_info': settings.COMPANY_INFO,
            'qr_code_base64': qr_code_base64,
            'logo_data_uri': logo_data_uri,
            'formatted_total_amount': format_currency(print_job.total_amount),
            'formatted_discount_amount': format_currency(print_job.discount_amount),
            'formatted_paid_amount': format_currency(print_job.paid_amount),
            'formatted_remaining_amount': format_currency(print_job.remaining_amount),
            'formatted_due_amount': format_currency(print_job.total_amount - print_job.discount_amount),
            'important_notes': important_notes_html,
            'formatted_items': [],
            'package_details': None
        }

        # Handle Package Details
        if print_job.package:
            context['package_details'] = {
                'name': print_job.package.name,
                'price': format_currency(print_job.package.price),
                'description': print_job.package.description,
            }

        # Handle PrintJob Items (Service Items)
        for item in print_job.items.all():
            item_description = item.service_item.name if item.service_item else (
                item.custom_description or item.description
            )
            context['formatted_items'].append({
                'description': item_description,
                'quantity': item.quantity,
                'formatted_unit_price': format_currency(item.unit_price),
                'formatted_total': format_currency(item.unit_price * item.quantity),
            })
            
        context['formatted_receipts'] = [
            {
                **receipt.__dict__,
                'formatted_paid_amount': format_currency(receipt.paid_amount),
                'payment_method_display': dict(PaymentReceipt.PAYMENT_METHOD_CHOICES).get(receipt.payment_method, receipt.payment_method),
            } for receipt in print_job.payment_receipts.all()
        ]

        html_string = render_to_string(template_name, context)

        css = CSS(string='''
            @font-face {
                font-family: 'Amiri';
                src: url('file://''' + os.path.join(settings.STATICFILES_DIRS[0], 'font/Amiri-Regular.ttf') + '''');
            }
            @font-face {
                font-family: 'Amiri';
                src: url('file://''' + os.path.join(settings.STATICFILES_DIRS[0], 'font/Amiri-Bold.ttf') + '''');
                font-weight: bold;
            }
        ''')

        return HTML(string=html_string).write_pdf(stylesheets=[css])
    except PrintJob.DoesNotExist:
        return None
    except Exception as e:
        print(f'Error generating PDF for print job {print_job_id}: {str(e)}')
        import traceback
        traceback.print_exc() # Print full traceback
        return None@shared_task
def generate_delivery_label_pdf_task(print_job_id, override_data=None):
    try:
        print_job = PrintJob.objects.get(id=print_job_id)
        template_name = 'print/print_delivery_label.html'
        
        # Build rich QR data
        recipient_name = override_data.get('recipient_name') if override_data else None
        if not recipient_name: recipient_name = print_job.client.name
        
        recipient_phone = override_data.get('recipient_phone') if override_data else None
        if not recipient_phone: recipient_phone = print_job.client.phone

        qr_data = f"Order: {print_job.receipt_number}\nTo: {recipient_name}\nPhone: {recipient_phone}"
        qr_code_base64 = generate_qr_code_base64(qr_data)

        # Get logo for the label using correct path
        logo_data_uri = None
        try:
            logo_path = os.path.join(settings.BASE_DIR, 'print', 'static', 'images', 'logo.png')
            if os.path.exists(logo_path):
                with open(logo_path, "rb") as image_file:
                    encoded_string = base64.b64encode(image_file.read()).decode('utf-8')
                    logo_data_uri = f"data:image/png;base64,{encoded_string}"
        except Exception as e:
            print(f"Error loading logo for delivery label: {e}")

        context = {
            'print_job': print_job,
            'company_info': settings.COMPANY_INFO,
            'qr_code_base64': qr_code_base64,
            'logo_data_uri': logo_data_uri,
            'override_data': override_data or {},
        }
        html_string = render_to_string(template_name, context)

        css = CSS(string='''
            @font-face {
                font-family: 'Amiri';
                src: url('file://''' + os.path.join(settings.STATICFILES_DIRS[0], 'font/Amiri-Regular.ttf') + '''');
            }
            @font-face {
                font-family: 'Amiri';
                src: url('file://''' + os.path.join(settings.STATICFILES_DIRS[0], 'font/Amiri-Bold.ttf') + '''');
                font-weight: bold;
            }
        ''')

        return HTML(string=html_string).write_pdf(stylesheets=[css])
    except PrintJob.DoesNotExist:
        return None
    except Exception as e:
        print(f'Error generating Delivery Label for job {print_job_id}: {str(e)}')
        return None

@shared_task
def generate_photo_booking_receipt_pdf_task(photo_session_id):
    try:
        photo_session = PhotoSession.objects.get(id=photo_session_id)
        template_name = 'print/photo_booking_receipt_template.html'
        qr_data = (
            f"Type: إيصال حجز\n"
            f"Booking No: {photo_session.receipt_number}\n"
            f"Client: {photo_session.client.name}\n"
            f"Paid Amount: {photo_session.paid_amount} ج.س.\n"
            f"Date: {photo_session.created_at.strftime('%Y-%m-%d')}"
        )
        qr_code_base64 = generate_qr_code_base64(qr_data)

        # Construct absolute path for the logo using STATIC_ROOT
        # logo_path = os.path.join(settings.STATIC_ROOT, settings.COMPANY_INFO['LOGO_PATH'])

        # Embed logo as data URI
        logo_data_uri = None
        try:
            logo_path = os.path.join(settings.BASE_DIR, 'print', 'static', 'images', 'logo.png')
            with open(logo_path, "rb") as image_file:
                encoded_string = base64.b64encode(image_file.read()).decode('utf-8')
            logo_data_uri = f"data:image/png;base64,{encoded_string}"
        except FileNotFoundError:
            pass # Logo will be missing, but report generation won't fail

        important_notes = get_important_notes('photo_booking_receipt')
        important_notes_html = convert_newlines_to_br(important_notes)

        context = {
            'photo_session': photo_session,
            'company_info': settings.COMPANY_INFO,
            'qr_code_base64': qr_code_base64,
            'logo_data_uri': logo_data_uri, # Use data URI
            'formatted_total_amount': format_currency(photo_session.total_amount),
            'formatted_discount_amount': format_currency(photo_session.discount_amount),
            'formatted_paid_amount': format_currency(photo_session.paid_amount),
            'formatted_remaining_amount': format_currency(photo_session.remaining_amount),
            'important_notes': important_notes_html,
            'formatted_items': [
                {
                    'service_name': item.service.name,
                    'quantity': item.quantity,
                    'formatted_price': format_currency(item.price_at_sale),
                    'formatted_total': format_currency(item.price_at_sale * item.quantity),
                } for item in photo_session.items.all()
            ],
            'session_time_range': photo_session.session_time.strftime('%H:%M') if photo_session.session_time else None
        }
        html_string = render_to_string(template_name, context)

        # Define the CSS with @font-face rules
        css = CSS(string='''
            @font-face {
                font-family: 'Amiri';
                src: url('file://''' + os.path.join(settings.STATICFILES_DIRS[0], 'font/Amiri-Regular.ttf') + '''');
            }
            @font-face {
                font-family: 'Amiri';
                src: url('file://''' + os.path.join(settings.STATICFILES_DIRS[0], 'font/Amiri-Bold.ttf') + '''');
                font-weight: bold;
            }
        ''')

        return HTML(string=html_string).write_pdf(stylesheets=[css])
    except PhotoSession.DoesNotExist:
        return None
    except Exception as e:
        import traceback
        print(f'Error generating PDF for photo session booking {photo_session_id}: {str(e)}')
        print(traceback.format_exc()) # Print full traceback
        raise e # Re-raise the exception to see the full traceback

@shared_task
def generate_photo_invoice_pdf_task(photo_session_id):
    try:
        photo_session = PhotoSession.objects.prefetch_related('payment_receipts').get(id=photo_session_id)
        template_name = 'print/photo_invoice_template.html'
        qr_data = (
            f"Type: فاتورة تصوير\\n"
            f"Invoice No: {photo_session.receipt_number}\\n"
            f"Client: {photo_session.client.name}\\n"
            f"Paid Amount: {photo_session.paid_amount} ج.س.\\n"
            f"Date: {photo_session.created_at.strftime('%Y-%m-%d')}"
        )
        qr_code_base64 = generate_qr_code_base64(qr_data)

        important_notes = get_important_notes('photo_invoice')
        important_notes_html = convert_newlines_to_br(important_notes)

        logo_data_uri = None
        try:
            logo_path = os.path.join(settings.BASE_DIR, 'print', 'static', 'images', 'logo.png')
            if os.path.exists(logo_path):
                with open(logo_path, "rb") as image_file:
                    encoded_string = base64.b64encode(image_file.read()).decode('utf-8')
                    logo_data_uri = f"data:image/png;base64,{encoded_string}"
        except FileNotFoundError:
            pass # Logo will be missing, but report generation won't fail

        payment_method_choices_dict = dict(PaymentReceipt.PAYMENT_METHOD_CHOICES)

        context = {
            'photo_session': photo_session,
            'company_info': settings.COMPANY_INFO,
            'qr_code_base64': qr_code_base64,
            'logo_data_uri': logo_data_uri,
            'formatted_total_amount': format_currency(photo_session.total_amount),
            'formatted_discount_amount': format_currency(photo_session.discount_amount),
            'formatted_paid_amount': format_currency(photo_session.paid_amount),
            'formatted_remaining_amount': format_currency(photo_session.remaining_amount),
            'important_notes': important_notes_html,
            'formatted_items': [
                {
                    'service_name': item.service.name,
                    'quantity': item.quantity,
                    'formatted_price': format_currency(item.price_at_sale),
                    'formatted_total': format_currency(item.price_at_sale * item.quantity),
                } for item in photo_session.items.all()
            ],
            'session_time_range': photo_session.session_time.strftime('%H:%M') if photo_session.session_time else None,
            'formatted_receipts': [
                {
                    **receipt.__dict__,
                    'formatted_paid_amount': format_currency(receipt.paid_amount),
                    'payment_method_display': payment_method_choices_dict.get(receipt.payment_method, receipt.payment_method),
                } for receipt in photo_session.payment_receipts.all()
            ]
        }

        html_string = render_to_string(template_name, context)

        css = CSS(string='''
            @font-face {
                font-family: 'Amiri';
                src: url('file://''' + os.path.join(settings.STATICFILES_DIRS[0], 'font/Amiri-Regular.ttf') + '''');
            }
            @font-face {
                font-family: 'Amiri';
                src: url('file://''' + os.path.join(settings.STATICFILES_DIRS[0], 'font/Amiri-Bold.ttf') + '''');
                font-weight: bold;
            }
        ''')

        return HTML(string=html_string).write_pdf(stylesheets=[css])
    except PhotoSession.DoesNotExist:
        return None
    except Exception as e:
        import traceback
        print(f'Error generating PDF for photo session invoice {photo_session_id}: {str(e)}')
        print(traceback.format_exc()) # Print full traceback
        return None
