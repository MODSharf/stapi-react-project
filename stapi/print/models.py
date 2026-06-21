from django.db import models
from django.contrib.auth.models import User
from django.utils import timezone
from django.utils.translation import gettext_lazy as _
from decimal import Decimal # Import Decimal for financial calculations

# ===========================================================================
# نموذج الدور (لتحديد صلاحيات المستخدم)
# ===========================================================================
class Role(models.Model):
    name = models.CharField(max_length=100, unique=True, verbose_name='اسم الدور')
    description = models.TextField(blank=True, null=True, verbose_name='وصف الدور')

    class Meta:
        verbose_name = 'دور'
        verbose_name_plural = 'الأدوار'

    def __str__(self):
        return self.name

# ===========================================================================
# نموذج الملف الشخصي للمستخدم (لربط الدور بالمستخدم)
# ===========================================================================
class Profile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='profile')
    roles = models.ManyToManyField(Role, related_name='profiles', verbose_name='الأدوار')

    class Meta:
        verbose_name = 'ملف شخصي'
        verbose_name_plural = 'ملفات شخصية'
        permissions = [
            ("view_user_list", "Can view list of all users"),
            ("add_user", "Can add new users"),
            ("change_user_roles", "Can change user roles"),
            ("change_user_permissions", "Can change user permissions"),
            ("delete_user", "Can delete users"),
        ]

    def __str__(self):
        return f"{self.user.username}'s Profile"

# ===========================================================================
# نموذج العميل
# ===========================================================================
class Client(models.Model):
    name = models.CharField(max_length=255, verbose_name='اسم العميل')
    phone = models.CharField(max_length=20, unique=True, blank=True, null=True, verbose_name='رقم الهاتف')
    gender = models.CharField(max_length=10, choices=[('male', 'ذكر'), ('female', 'أنثى')], null=True, blank=True, verbose_name="النوع")
    email = models.EmailField(max_length=255, blank=True, null=True, verbose_name='البريد الإلكتروني')
    address = models.TextField(blank=True, null=True, verbose_name='العنوان')
    created_at = models.DateTimeField(auto_now_add=True, verbose_name='تاريخ الإنشاء')
    updated_at = models.DateTimeField(auto_now=True, verbose_name='تاريخ آخر تحديث')

    class Meta:
        verbose_name = 'العميل'
        verbose_name_plural = 'العملاء'
        ordering = ['-created_at']

    def __str__(self):
        return self.name

# ===========================================================================
# نموذج طلب الطباعة
# ===========================================================================
class PrintJob(models.Model):
    STATUS_CHOICES = (
        ('pending', 'مجدولة'),
        ('in_printing', 'قيد الطباعة'),
        ('in_packaging', 'قيد التغليف'),
        ('ready_for_delivery', 'جاهزة للتسليم'),
        ('delivered', 'تم التسليم'),
    )
    FINANCIAL_STATUS_CHOICES = (
        ('incomplete', 'غير مكتملة'),
        ('completed', 'مكتملة'),
    )
    receipt_number = models.CharField(max_length=50, unique=True, blank=True, null=True, verbose_name='رقم الإيصال')
    client = models.ForeignKey(Client, on_delete=models.CASCADE, related_name='print_jobs', verbose_name='العميل')
    package = models.ForeignKey("PhotographyPackage", on_delete=models.SET_NULL, null=True, blank=True, related_name='print_jobs', verbose_name='الباقة')
    discount_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0, verbose_name='مبلغ الخصم')
    delivery_date = models.DateField(verbose_name='تاريخ التسليم المتوقع')
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending', verbose_name='الحالة')
    notes = models.TextField(blank=True, null=True, verbose_name='ملاحظات')
    design_file_info = models.TextField(blank=True, null=True, verbose_name='معلومات ملف التصميم') # New field
    financial_status = models.CharField(max_length=20, choices=FINANCIAL_STATUS_CHOICES, default='incomplete', verbose_name='الحالة المالية')
    issued_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='issued_print_jobs', verbose_name='صدر عن')
    created_at = models.DateTimeField(auto_now_add=True, verbose_name='تاريخ الإنشاء')
    updated_at = models.DateTimeField(auto_now=True, verbose_name='تاريخ آخر تحديث')

    class Meta:
        verbose_name = 'طلب طباعة'
        verbose_name_plural = 'طلبات الطباعة'
        ordering = ['-created_at']
        permissions = [
            ("process_print_job_payments", "Can process payments for print jobs"),
        ]

    def __str__(self):
        return f"طلب طباعة #{self.receipt_number or self.id} - {self.client.name}"

    @property
    def total_amount(self):
        return sum(item.total_price for item in self.items.all())

    @property
    def paid_amount(self):
        return sum(receipt.paid_amount for receipt in self.payment_receipts.all() if receipt.receipt_type == 'printing')

    @property
    def remaining_amount(self):
        return self.total_amount - self.paid_amount



# ===========================================================================
# نماذج خيارات عناصر طلب الطباعة (جديد)
# ===========================================================================

class PrintDescriptionOption(models.Model):
    name = models.CharField(max_length=255, unique=True, verbose_name='الوصف')
    is_active = models.BooleanField(default=True, verbose_name='نشط')
    created_at = models.DateTimeField(auto_now_add=True, verbose_name='تاريخ الإنشاء')
    updated_at = models.DateTimeField(auto_now=True, verbose_name='تاريخ آخر تحديث')

    class Meta:
        verbose_name = 'خيار وصف الطباعة'
        verbose_name_plural = 'خيارات وصف الطباعة'
        ordering = ['name']

    def __str__(self):
        return self.name

class PrintTypeOption(models.Model):
    name = models.CharField(max_length=50, unique=True, verbose_name='نوع الطباعة')
    is_active = models.BooleanField(default=True, verbose_name='نشط')
    created_at = models.DateTimeField(auto_now_add=True, verbose_name='تاريخ الإنشاء')
    updated_at = models.DateTimeField(auto_now=True, verbose_name='تاريخ آخر تحديث')

    class Meta:
        verbose_name = 'خيار نوع الطباعة'
        verbose_name_plural = 'خيارات نوع الطباعة'
        ordering = ['name']

    def __str__(self):
        return self.name

class PrintSizeOption(models.Model):
    name = models.CharField(max_length=50, unique=True, verbose_name='المقاس')
    is_active = models.BooleanField(default=True, verbose_name='نشط')
    created_at = models.DateTimeField(auto_now_add=True, verbose_name='تاريخ الإنشاء')
    updated_at = models.DateTimeField(auto_now=True, verbose_name='تاريخ آخر تحديث')

    class Meta:
        verbose_name = 'خيار مقاس الطباعة'
        verbose_name_plural = 'خيارات مقاس الطباعة'
        ordering = ['name']

    def __str__(self):
        return self.name

class PrintMaterialOption(models.Model):
    name = models.CharField(max_length=50, unique=True, verbose_name='الخامة')
    is_active = models.BooleanField(default=True, verbose_name='نشط')
    created_at = models.DateTimeField(auto_now_add=True, verbose_name='تاريخ الإنشاء')
    updated_at = models.DateTimeField(auto_now=True, verbose_name='تاريخ آخر تحديث')

    class Meta:
        verbose_name = 'خيار خامة الطباعة'
        verbose_name_plural = 'خيارات خامة الطباعة'
        ordering = ['name']

    def __str__(self):
        return self.name
        
# ===========================================================================
# نموذج عنصر طلب الطباعة (جديد)
# ===========================================================================
class PrintJobItem(models.Model):
    print_job = models.ForeignKey(PrintJob, on_delete=models.CASCADE, related_name='items', verbose_name='طلب الطباعة')
    service_item = models.ForeignKey("ServiceItem", on_delete=models.SET_NULL, null=True, blank=True, related_name='print_items', verbose_name='الصنف المختار')

    # Description
    description_option = models.ForeignKey(PrintDescriptionOption, on_delete=models.SET_NULL, null=True, blank=True, verbose_name='الوصف (من الخيارات)')
    custom_description = models.TextField(blank=True, null=True, verbose_name='الوصف (يدوي)')

    # Print Type
    print_type_option = models.ForeignKey(PrintTypeOption, on_delete=models.SET_NULL, null=True, blank=True, verbose_name='نوع الطباعة (من الخيارات)')
    custom_print_type = models.CharField(max_length=50, blank=True, null=True, verbose_name='نوع الطباعة (يدوي)')

    # Size
    size_option = models.ForeignKey(PrintSizeOption, on_delete=models.SET_NULL, null=True, blank=True, verbose_name='المقاس (من الخيارات)')
    custom_size = models.CharField(max_length=50, blank=True, null=True, verbose_name='المقاس (يدوي)')

    # Material
    material_option = models.ForeignKey(PrintMaterialOption, on_delete=models.SET_NULL, null=True, blank=True, verbose_name='الخامة (من الخيارات)')
    custom_material = models.CharField(max_length=50, blank=True, null=True, verbose_name='الخامة (يدوي)')

    quantity = models.IntegerField(verbose_name='الكمية')
    unit_price = models.DecimalField(max_digits=10, decimal_places=2, verbose_name='سعر الوحدة')
    notes = models.TextField(blank=True, null=True, verbose_name='ملاحظات العنصر')

    class Meta:
        verbose_name = 'عنصر طلب طباعة'
        verbose_name_plural = 'عناصر طلبات الطباعة'

    def __str__(self):
        return f"{self.quantity} x {self.description} ({self.print_type})"

    @property
    def total_price(self):
        return self.quantity * self.unit_price

    @property
    def description(self):
        return self.custom_description or (self.description_option.name if self.description_option else '')

    @property
    def print_type(self):
        return self.custom_print_type or (self.print_type_option.name if self.print_type_option else '')

    @property
    def size(self):
        return self.custom_size or (self.size_option.name if self.size_option else '')

    @property
    def material(self):
        return self.custom_material or (self.material_option.name if self.material_option else '')

# ===========================================================================
# نموذج باقة التصوير (جديد) - تم إضافة الحقول هنا
# ===========================================================================
class PhotographyPackage(models.Model):
    PACKAGE_TYPE_CHOICES = (
        ('photography', 'تصوير'),
        ('printing', 'طباعة'),
        ('both', 'كلاهما'),
    )
    name = models.CharField(max_length=255, verbose_name='اسم الباقة')
    package_type = models.CharField(max_length=20, choices=PACKAGE_TYPE_CHOICES, default='photography', verbose_name='نوع الباقة')
    description = models.TextField(blank=True, null=True, verbose_name='الوصف')
    price = models.DecimalField(max_digits=10, decimal_places=2, verbose_name='السعر')
    # ... بقية الحقول ...
    # الحقول التي كانت مفقودة وتسببت في الخطأ:
    num_photos_digital = models.IntegerField(default=0, verbose_name='عدد الصور الرقمية المضمنة')
    num_photos_printed = models.IntegerField(default=0, verbose_name='عدد الصور المطبوعة المضمنة')
    includes_album = models.BooleanField(default=False, verbose_name='يتضمن ألبوم')
    includes_frame = models.BooleanField(default=False, verbose_name='يتضمن إطار')
    
    is_active = models.BooleanField(default=True, verbose_name='نشطة')
    created_at = models.DateTimeField(auto_now_add=True, verbose_name='تاريخ الإنشاء')
    updated_at = models.DateTimeField(auto_now=True, verbose_name='تاريخ آخر تحديث')

    class Meta:
        verbose_name = 'باقة تصوير'
        verbose_name_plural = 'باقات التصوير'
        ordering = ['name']

    def __str__(self):
        return self.name

# ===========================================================================
# نموذج المصور (جديد)
# ===========================================================================
class Photographer(models.Model):
    name = models.CharField(max_length=255, verbose_name='اسم المصور')
    phone = models.CharField(max_length=20, blank=True, null=True, unique=True, verbose_name='رقم الهاتف')
    email = models.EmailField(max_length=255, blank=True, null=True, verbose_name='البريد الإلكتروني')
    specialization = models.CharField(max_length=100, blank=True, null=True, verbose_name='التخصص')
    is_active = models.BooleanField(default=True, verbose_name='نشط')
    created_at = models.DateTimeField(auto_now_add=True, verbose_name='تاريخ الإنشاء')
    updated_at = models.DateTimeField(auto_now=True, verbose_name='تاريخ آخر تحديث')

    class Meta:
        verbose_name = 'المصور'
        verbose_name_plural = 'المصورون'
        ordering = ['name']

    def __str__(self):
        return self.name

# ===========================================================================
# نموذج جلسة التصوير (تعديلات وإضافات جديدة)
# ===========================================================================
class PhotoSession(models.Model):
    STATUS_CHOICES = (
        ('scheduled', 'مجدولة'),
        ('in_shooting', 'قيد التصوير'),
        ('in_editing', 'تحت التعديل'),
        ('in_printing', 'قيد الطباعة'),
        ('ready_for_delivery', 'جاهزة للتسليم'),
        ('delivered', 'تم التسليم'),
    )
    # خيارات جديدة لحالة التعديل/المعالجة
    FINANCIAL_STATUS_CHOICES = (
        ('incomplete', 'غير مكتملة'),
        ('partially_paid', 'مدفوعة جزئياً'),
        ('fully_paid', 'مدفوعة بالكامل'),
    )
    # خيارات جديدة لنوع الحدث/التصوير
    EVENT_TYPE_CHOICES = (
        ('wedding', 'زفاف'),
        ('portrait', 'بورتريه'),
        ('product', 'منتجات'),
        ('event', 'فعالية'),
        ('other', 'أخرى'),
    )

    receipt_number = models.CharField(max_length=50, unique=True, blank=True, null=True, verbose_name='رقم إيصال الجلسة')
    client = models.ForeignKey(Client, on_delete=models.CASCADE, related_name='photo_sessions', verbose_name='العميل')
    package = models.ForeignKey(PhotographyPackage, on_delete=models.SET_NULL, null=True, blank=True, related_name='sessions', verbose_name='الباقة')
    photographer = models.ForeignKey(Photographer, on_delete=models.SET_NULL, null=True, blank=True, related_name='assigned_sessions', verbose_name='المصور المعين')
    session_date = models.DateField(verbose_name='تاريخ الجلسة')
    session_time = models.TimeField(blank=True, null=True, verbose_name='وقت الجلسة')
    location = models.CharField(max_length=255, blank=True, null=True, verbose_name='الموقع')
    total_amount = models.DecimalField(max_digits=10, decimal_places=2, verbose_name='المبلغ الإجمالي')
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='scheduled', verbose_name='الحالة')
    notes = models.TextField(blank=True, null=True, verbose_name='ملاحظات')
    
    # --- الحقول الجديدة المتفق عليها ---
    event_type = models.CharField(max_length=50, choices=EVENT_TYPE_CHOICES, blank=True, null=True, verbose_name='نوع الحدث/التصوير')
    final_delivery_date = models.DateField(blank=True, null=True, verbose_name='تاريخ التسليم النهائي')
    num_digital_photos_delivered = models.IntegerField(default=0, blank=True, null=True, verbose_name='عدد الصور الرقمية المسلمة')
    num_printed_photos_delivered = models.IntegerField(default=0, blank=True, null=True, verbose_name='عدد الصور المطبوعة المسلمة')
    photo_serial_number = models.CharField(max_length=100, blank=True, null=True, verbose_name='رقم مسلسل الصورة')
    final_gallery_link = models.CharField(max_length=255, blank=True, null=True, verbose_name='رابط المعرض النهائي')
    financial_status = models.CharField(max_length=20, choices=FINANCIAL_STATUS_CHOICES, default='incomplete', verbose_name='الحالة المالية')
    agreement_notes = models.TextField(blank=True, null=True, verbose_name='ملاحظات الاتفاقية')
    # --- الحقول الجديدة المتفق عليها ---
    discount_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0, verbose_name="مبلغ الخصم")
    discount_authorized_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, verbose_name="تم اعتماد الخصم بواسطة")

    digital_photos_delivered = models.BooleanField(default=False, verbose_name='تم تسليم الصور الرقمية')
    printed_photos_delivered = models.BooleanField(default=False, verbose_name='تم تسليم الصور المطبوعة')
    album_delivered = models.BooleanField(default=False, verbose_name='تم تسليم الألبوم')
    frame_delivered = models.BooleanField(default=False, verbose_name='تم تسليم الإطار')
    issued_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='issued_photo_sessions', verbose_name='صدر عن')
    created_at = models.DateTimeField(auto_now_add=True, verbose_name='تاريخ الإنشاء')
    updated_at = models.DateTimeField(auto_now=True, verbose_name='تاريخ آخر تحديث')

    class Meta:
        verbose_name = 'جلسة تصوير'
        verbose_name_plural = 'جلسات التصوير'
        ordering = ['-session_date', '-session_time']
        permissions = [
            ("change_session_schedule", "Can change photo session date and time"),
            ("assign_session_photographer", "Can assign photographer to a session"),
            ("process_session_payments", "Can process payments for photo sessions"),
        ]

    def __str__(self):
        return f"جلسة تصوير #{self.receipt_number or self.id} - {self.client.name} - {self.session_date}"

    @property
    def paid_amount(self):
        return sum(receipt.paid_amount for receipt in self.payment_receipts.all() if receipt.receipt_type == 'photography')

    @property
    def remaining_amount(self):
        return self.total_amount - self.paid_amount

    def update_financial_status(self):
        if self.paid_amount == 0:
            self.financial_status = 'incomplete'
        elif self.paid_amount < self.total_amount:
            self.financial_status = 'partially_paid'
        else: # self.paid_amount >= self.total_amount
            self.financial_status = 'fully_paid'
        self.save(update_fields=['financial_status'])

    def save(self, *args, **kwargs):
        is_new = self._state.adding
        old_status = None
        if not is_new:
            old_status = PhotoSession.objects.get(pk=self.pk).status

        if not self.receipt_number and is_new:
            now = timezone.now()
            super().save(*args, **kwargs) 
            self.receipt_number = f"PHO-{now.strftime('%Y%m%d%H%M%S')}-{self.id}"
            self.save(update_fields=['receipt_number'])
        else:
            super().save(*args, **kwargs)

# ===========================================================================
# موديلات الخدمات والبنود الجديدة
# ===========================================================================
class ServiceItem(models.Model):
    SERVICE_TYPE_CHOICES = (
        ('photography', 'تصوير'),
        ('printing', 'طباعة'),
        ('both', 'كلاهما'),
    )
    name = models.CharField(max_length=200, verbose_name="اسم الخدمة")
    unit_price = models.DecimalField(max_digits=10, decimal_places=2, verbose_name="سعر الوحدة")
    service_type = models.CharField(max_length=20, choices=SERVICE_TYPE_CHOICES, default='photography', verbose_name='نوع الخدمة/الصنف')
    is_active = models.BooleanField(default=True, verbose_name="مفعل")
    def __str__(self): return f"{self.name} ({self.unit_price})"

class SessionItem(models.Model):
    photo_session = models.ForeignKey(PhotoSession, related_name='items', on_delete=models.CASCADE)
    service = models.ForeignKey(ServiceItem, on_delete=models.PROTECT)
    quantity = models.IntegerField(default=1)
    price_at_sale = models.DecimalField(max_digits=10, decimal_places=2)
    def __str__(self): return f"{self.service.name} x {self.quantity}"

# ===========================================================================
# نموذج إيصال الدفع
# ===========================================================================
class PaymentReceipt(models.Model):
    RECEIPT_TYPE_CHOICES = (
        ('printing', 'طباعة'),
        ('photography', 'تصوير'), # نوع جديد
    )
    PAYMENT_METHOD_CHOICES = [
        ('cash', _('Cash')),
        ('bankak', _('Bankak')),
        ('check', _('Check')),
        ('bank_transfer', _('Bank Transfer')),
        ('other', _('Other')),
    ]

    receipt_number = models.CharField(max_length=50, unique=True, blank=True, null=True, verbose_name='رقم الإيصال')
    # علاقة ForeignKey لطلب الطباعة (اختيارية) - تم تغيير on_delete
    printing = models.ForeignKey(PrintJob, on_delete=models.SET_NULL, null=True, blank=True, related_name='payment_receipts', verbose_name='طلب الطباعة')
    # علاقة ForeignKey لجلسة التصوير (اختيارية) - تم تفعيلها وتغيير on_delete
    photography_session = models.ForeignKey(PhotoSession, on_delete=models.SET_NULL, null=True, blank=True, related_name='payment_receipts', verbose_name='جلسة التصوير')
    
    receipt_type = models.CharField(max_length=20, choices=RECEIPT_TYPE_CHOICES, verbose_name='نوع الإيصال')
    total_amount = models.DecimalField(max_digits=10, decimal_places=2, verbose_name='المبلغ الكلي للدفعة')
    paid_amount = models.DecimalField(max_digits=10, decimal_places=2, verbose_name='المبلغ المدفوع فعلياً') 
    payment_method = models.CharField(max_length=50, choices=PAYMENT_METHOD_CHOICES, verbose_name='طريقة الدفع')
    notes = models.TextField(blank=True, null=True, verbose_name='ملاحظات')
    issued_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='issued_receipts', verbose_name='صدر عن')
    date_issued = models.DateTimeField(auto_now_add=True, verbose_name='تاريخ الإصدار')
    updated_at = models.DateTimeField(auto_now=True, verbose_name='تاريخ آخر تحديث')

    class Meta:
        verbose_name = 'إيصال دفع'
        verbose_name_plural = 'إيصالات الدفع'
        ordering = ['-date_issued']

    def __str__(self):
        return f"إيصال #{self.receipt_number or self.id} - {self.paid_amount}"

    def save(self, *args, **kwargs):
        is_new = self._state.adding
        if not self.receipt_number and is_new:
            now = timezone.now()
            # Generate receipt number based on type
            if self.receipt_type == 'printing':
                prefix = "RCPT-PRN"
            elif self.receipt_type == 'photography':
                prefix = "RCPT-PHO"
            else:
                prefix = "RCPT" 
            
            super().save(*args, **kwargs) # Save once to get an ID
            self.receipt_number = f"{prefix}-{now.strftime('%Y%m%d%H%M%S')}-{self.id}"
            self.save(update_fields=['receipt_number']) # Save again to update receipt number
        else:
            super().save(*args, **kwargs)

# ===========================================================================
# نموذج التنبيهات (Alerts) - لم يتم استخدامه بعد ولكن معرف للرجوع إليه
# ===========================================================================
class Alert(models.Model):
    ALERT_TYPES = (
        ('low_stock', 'نقص مخزون'),
        ('overdue_payment', 'دفعة متأخرة'),
        ('new_job', 'طلب جديد'),
        ('other', 'أخرى'),
    )
    message = models.TextField(verbose_name='الرسالة')
    alert_type = models.CharField(max_length=50, choices=ALERT_TYPES, default='other', verbose_name='نوع التنبيه')
    is_read = models.BooleanField(default=False, verbose_name='تمت القراءة')
    created_at = models.DateTimeField(auto_now_add=True, verbose_name='تاريخ الإنشاء')
    user = models.ForeignKey(User, on_delete=models.CASCADE, null=True, blank=True, related_name='alerts', verbose_name='المستخدم المستهدف')
    roles = models.ManyToManyField(Role, related_name='alerts', blank=True, verbose_name='الأدوار المستهدفة') # NEW: Link to roles
    print_job = models.ForeignKey(PrintJob, on_delete=models.CASCADE, null=True, blank=True, related_name='alerts', verbose_name='طلب الطباعة المرتبط')
    photo_session = models.ForeignKey(PhotoSession, on_delete=models.CASCADE, null=True, blank=True, related_name='alerts', verbose_name='جلسة التصوير المرتبطة')

    class Meta:
        verbose_name = 'تنبيه'
        verbose_name_plural = 'تنبيهات'
        ordering = ['-created_at']

    def __str__(self):
        return f"تنبيه ({self.get_alert_type_display()}): {self.message[:50]}..."


# ===========================================================================
# نموذج إعدادات النظام (Persistent Settings)
# ===========================================================================
class SystemSetting(models.Model):
    packages_enabled = models.BooleanField(default=True, verbose_name="تفعيل نظام الباقات")
    custom_selection_enabled = models.BooleanField(default=True, verbose_name="تفعيل بناء الطلب (الأصناف)")
    discount_cap = models.IntegerField(default=15, verbose_name="أقصى نسبة خصم مسموحة (%)")
    updated_at = models.DateTimeField(auto_now=True, verbose_name="تاريخ التحديث")

    class Meta:
        verbose_name = "إعدادات النظام"
        verbose_name_plural = "إعدادات النظام"

    def __str__(self):
        return "إعدادات النظام العامة"

    @classmethod
    def get_settings(cls):
        obj, created = cls.objects.get_or_create(id=1)
        return obj

class Expense(models.Model):
    PAYMENT_METHOD_CHOICES = [
        ('cash', 'كاش'),
        ('bankak', 'بنكك'),
    ]
    amount = models.DecimalField(max_digits=10, decimal_places=2, verbose_name="المبلغ")
    reason = models.CharField(max_length=255, verbose_name="السبب")
    notes = models.TextField(blank=True, null=True, verbose_name="ملاحظات")
    payment_method = models.CharField(max_length=20, choices=PAYMENT_METHOD_CHOICES, default='cash', verbose_name="طريقة الدفع")
    user = models.ForeignKey(User, on_delete=models.CASCADE, verbose_name="الموظف")
    created_at = models.DateTimeField(auto_now_add=True, verbose_name="التاريخ")

    class Meta:
        verbose_name = "مصروف"
        verbose_name_plural = "المصروفات"
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.reason} - {self.amount}"

class ImportantNote(models.Model):
    name = models.CharField(max_length=100, unique=True, verbose_name=_("Name"))
    content = models.TextField(verbose_name=_("Content"))
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='important_notes', verbose_name=_("User"))
    created_at = models.DateTimeField(auto_now_add=True, verbose_name=_("Created At"))

    def __str__(self):
        return f"Note for {self.user.username} at {self.created_at}"

    class Meta:
        verbose_name = _("Important Note")
        verbose_name_plural = _("Important Notes")
        ordering = ['-created_at']

# ===========================================================================
# نموذج الحجز (مثال - إذا كنت ستضيفه لاحقًا)
# ===========================================================================
# class Booking(models.Model):
#     client = models.ForeignKey(Client, on_delete=models.CASCADE, related_name='bookings', verbose_name='العميل')
#     booking_date = models.DateField(verbose_name='تاريخ الحجز')
#     booking_time = models.TimeField(verbose_name='وقت الحجز')
#     service_type = models.CharField(max_length=100, verbose_name='نوع الخدمة') 
#     total_amount = models.DecimalField(max_digits=10, decimal_places=2, verbose_name='المبلغ الإجمالي للحجز')
#     paid_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0.00, verbose_name='المبلغ المدفوع للحجز')
#     notes = models.TextField(blank=True, null=True, verbose_name='ملاحظات الحجز')
#     status = models.CharField(max_length=20, default='scheduled', verbose_name='حالة الحجز') 
#     issued_by = models.CharField(max_length=100, blank=True, null=True, verbose_name='صدر عن')
#     created_at = models.DateTimeField(auto_now_add=True, verbose_name='تاريخ الإنشاء')
#     updated_at = models.DateTimeField(auto_now=True, verbose_name='آخر تحديث')

#     class Meta:
#         verbose_name = 'حجز'
#         verbose_name_plural = 'الحجوزات'
#         ordering = ['-created_at']

#     def __str__(self):
#         return f"حجز لـ {self.client.name} في {self.booking_date}"