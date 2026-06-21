from django.utils import timezone
import re
from rest_framework import serializers
from django.contrib.auth.models import User, Permission, ContentType, Group

class GroupSerializer(serializers.ModelSerializer):
    class Meta:
        model = Group
        fields = '__all__'
 # Import Permission model
from django.utils.translation import gettext_lazy as _
from .models import (
    Client, PrintJob, PaymentReceipt, Profile, Role, PhotographyPackage, 
    Photographer, PhotoSession, Alert, PrintJobItem, ImportantNote,
    PrintDescriptionOption, PrintTypeOption, PrintSizeOption, PrintMaterialOption,
    ServiceItem, SessionItem, Expense
)


class PermissionSerializer(serializers.ModelSerializer):
    app_label = serializers.CharField(source='content_type.app_label', read_only=True)
    model = serializers.CharField(source='content_type.model', read_only=True)

    class Meta:
        model = Permission
        fields = ('id', 'name', 'codename', 'app_label', 'model')


class ContentTypeSerializer(serializers.ModelSerializer):
    class Meta:
        model = ContentType
        fields = ('id', 'app_label', 'model')


class RoleSerializer(serializers.ModelSerializer):
    class Meta:
        model = Role
        fields = '__all__'


# ===========================================================================
# 1. User Serializer (لجلب بيانات المستخدم الأساسية وإنشاء/تحديث Profile)
# ===========================================================================
class UserSerializer(serializers.ModelSerializer):
    roles = serializers.SlugRelatedField(
        many=True,
        read_only=True,
        slug_field='name',
        source='profile.roles'
    )
    user_permissions = serializers.SerializerMethodField() # NEW: Field for user permissions
    is_staff = serializers.BooleanField(read_only=True) # NEW: Expose is_staff
    is_superuser = serializers.BooleanField(read_only=True) # NEW: Expose is_superuser

    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'first_name', 'last_name', 'roles', 'password', 'is_staff', 'is_superuser', 'user_permissions']
        extra_kwargs = {
            'password': {'write_only': True, 'required': False},
            'email': {'required': False, 'allow_blank': True},
            'first_name': {'required': False, 'allow_blank': True},
            'last_name': {'required': False, 'allow_blank': True},
        }
        read_only_fields = ['roles', 'is_staff', 'is_superuser', 'user_permissions']

    def get_user_permissions(self, obj):
        # Get all permissions for the user, including those from groups/roles
        if obj.is_anonymous:
            return []
        return list(obj.get_all_permissions())

    def create(self, validated_data):
        roles_data = self.context['request'].data.get('roles', [])
        password = validated_data.pop('password', None)
        user = User.objects.create(**validated_data)
        if password:
            user.set_password(password)
            user.save()
        profile = Profile.objects.create(user=user)
        roles = Role.objects.filter(name__in=roles_data)
        profile.roles.set(roles)

        # Add user to corresponding groups
        for role in roles:
            group, created = Group.objects.get_or_create(name=role.name)
            user.groups.add(group)

        return user

    def update(self, instance, validated_data):
        roles_data = self.context['request'].data.get('roles')
        if roles_data is not None:
            roles = Role.objects.filter(name__in=roles_data)
            instance.profile.roles.set(roles)

            # Update user's group memberships
            instance.groups.clear()
            for role in roles:
                group, created = Group.objects.get_or_create(name=role.name)
                instance.groups.add(group)

        password = validated_data.pop('password', None)
        if password:
            instance.set_password(password)

        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()
        return instance

# ===========================================================================
# 2. Profile Serializer (لإدارة ملفات تعريف المستخدمين - يستخدم بشكل أساسي داخليًا)
# ===========================================================================
class ProfileSerializer(serializers.ModelSerializer):
    user = serializers.StringRelatedField(read_only=True)
    roles = serializers.StringRelatedField(many=True, read_only=True)

    class Meta:
        model = Profile
        fields = ['id', 'user', 'roles']
        read_only_fields = ['user']

# ===========================================================================
# 3. Client Serializer
# ===========================================================================
class ClientSerializer(serializers.ModelSerializer):
    total_remaining_print_jobs = serializers.SerializerMethodField()
    total_remaining_photo_sessions = serializers.SerializerMethodField()
    total_remaining_amount_on_jobs = serializers.SerializerMethodField()

    class Meta:
        model = Client
        fields = [
            'id', 'name', 'phone', 'email', 'address', 'created_at', 'updated_at',
            'total_remaining_amount_on_jobs',
            'total_remaining_print_jobs',
            'total_remaining_photo_sessions',
        ]

    def get_total_remaining_print_jobs(self, obj):
        return sum(job.remaining_amount for job in obj.print_jobs.all())

    def get_total_remaining_photo_sessions(self, obj):
        return sum(session.remaining_amount for session in obj.photo_sessions.all())

    def get_total_remaining_amount_on_jobs(self, obj):
        return self.get_total_remaining_print_jobs(obj) + self.get_total_remaining_photo_sessions(obj)


# ===========================================================================
# 4. Photography Package Serializer
# ===========================================================================
class PhotographyPackageSerializer(serializers.ModelSerializer):
    class Meta:
        model = PhotographyPackage
        fields = '__all__'

# ===========================================================================
# 4. Print Item Option Serializers (جديد)
# ===========================================================================

class PrintDescriptionOptionSerializer(serializers.ModelSerializer):
    class Meta:
        model = PrintDescriptionOption
        fields = '__all__'

class PrintTypeOptionSerializer(serializers.ModelSerializer):
    class Meta:
        model = PrintTypeOption
        fields = '__all__'

class PrintSizeOptionSerializer(serializers.ModelSerializer):
    class Meta:
        model = PrintSizeOption
        fields = '__all__'

class PrintMaterialOptionSerializer(serializers.ModelSerializer):
    class Meta:
        model = PrintMaterialOption
        fields = '__all__'

# ===========================================================================
# 5. Photographer Serializer
# ===========================================================================
class PhotographerSerializer(serializers.ModelSerializer):
    class Meta:
        model = Photographer
        fields = '__all__'

# ===========================================================================
# 5. Service & Session Item Serializers (جديد)
# ===========================================================================
class ServiceItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = ServiceItem
        fields = ['id', 'name', 'unit_price', 'service_type', 'is_active']

class SessionItemSerializer(serializers.ModelSerializer):
    service_name = serializers.CharField(source='service.name', read_only=True)
    class Meta:
        model = SessionItem
        fields = ['id', 'service', 'service_name', 'quantity', 'price_at_sale']


# ===========================================================================
# 6. Payment Receipt Serializer
# ===========================================================================
class PaymentReceiptSerializer(serializers.ModelSerializer):
    payment_method = serializers.CharField(read_only=True) # Explicitly include payment_method
    payment_method_display = serializers.SerializerMethodField() # Use a new name to avoid conflict
    get_receipt_type_display = serializers.CharField(read_only=True)

    printing_id = serializers.PrimaryKeyRelatedField(source='printing', read_only=True)
    printing_receipt_number = serializers.CharField(source='printing.receipt_number', read_only=True)
    printing_total_amount = serializers.DecimalField(source='printing.total_amount', max_digits=10, decimal_places=2, read_only=True)
    printing_paid_amount = serializers.DecimalField(source='printing.paid_amount', max_digits=10, decimal_places=2, read_only=True)
    printing_remaining_amount = serializers.DecimalField(source='printing.remaining_amount', max_digits=10, decimal_places=2, read_only=True)

    issued_by_username = serializers.CharField(source='issued_by.username', read_only=True)

    photography_session_id = serializers.PrimaryKeyRelatedField(source='photography_session', read_only=True)
    photography_session_receipt_number = serializers.CharField(source='photography_session.receipt_number', read_only=True)
    photography_session_total_amount = serializers.DecimalField(source='photography_session.total_amount', max_digits=10, decimal_places=2, read_only=True)
    photography_session_paid_amount = serializers.DecimalField(max_digits=10, decimal_places=2, read_only=True)
    photography_session_remaining_amount = serializers.DecimalField(max_digits=10, decimal_places=2, read_only=True)

    def get_payment_method_display(self, obj):
        return obj.get_payment_method_display()

    class Meta:
        model = PaymentReceipt
        fields = [
            'id', 'receipt_number', 'receipt_type', 'get_receipt_type_display',
            'printing', 'total_amount', 'paid_amount', 'date_issued',
            'payment_method', 'payment_method_display', 'notes', 'issued_by',
            'issued_by_username',
            'printing_id', 'printing_receipt_number', 'printing_total_amount',
            'printing_paid_amount', 'printing_remaining_amount',
            'photography_session_id', 'photography_session_receipt_number',
            'photography_session_total_amount', 'photography_session_paid_amount',
            'photography_session_remaining_amount',
        ]
        read_only_fields = ['receipt_number', 'date_issued', 'issued_by']


# ===========================================================================
# 7. Print Job Serializer
# ===========================================================================
class PrintJobItemSerializer(serializers.ModelSerializer):
    description = serializers.CharField(read_only=True)
    print_type = serializers.CharField(read_only=True)
    size = serializers.CharField(read_only=True)
    material = serializers.CharField(read_only=True)

    class Meta:
        model = PrintJobItem
        fields = [
            'id', 'print_job', 'service_item', 'description_option', 'custom_description',
            'print_type_option', 'custom_print_type', 'size_option', 'custom_size',
            'material_option', 'custom_material', 'quantity', 'unit_price', 'notes',
            'description', 'print_type', 'size', 'material'
        ]
        extra_kwargs = {
            'print_job': {'required': False, 'allow_null': True}
        }

class ImportantNoteSerializer(serializers.ModelSerializer):
    user = serializers.StringRelatedField(read_only=True)

    class Meta:
        model = ImportantNote
        fields = ['id', 'name', 'content', 'user', 'created_at']


# ===========================================================================
# 7. Print Job Serializer
# ===========================================================================
class PrintJobSerializer(serializers.ModelSerializer):
    client = ClientSerializer(read_only=True)
    client_id = serializers.PrimaryKeyRelatedField(queryset=Client.objects.all(), source='client', write_only=True)
    
    package = PhotographyPackageSerializer(read_only=True)
    package_id = serializers.PrimaryKeyRelatedField(
        queryset=PhotographyPackage.objects.all(), source='package', 
        write_only=True, required=False, allow_null=True
    )

    # حقول إضافية للتعامل مع الدفعة الأولى عند الإنشاء
    initial_paid_amount = serializers.DecimalField(max_digits=10, decimal_places=2, write_only=True, required=False)
    payment_method = serializers.CharField(write_only=True, required=False, default='cash')

    status_display = serializers.CharField(source='get_status_display', read_only=True)
    financial_status_display = serializers.CharField(source='get_financial_status_display', read_only=True)

    total_amount = serializers.DecimalField(max_digits=10, decimal_places=2, read_only=True)
    paid_amount = serializers.DecimalField(max_digits=10, decimal_places=2, read_only=True)
    remaining_amount = serializers.DecimalField(max_digits=10, decimal_places=2, read_only=True)

    payment_receipts = PaymentReceiptSerializer(many=True, read_only=True)
    items = PrintJobItemSerializer(many=True, required=False) # Nested serializer for items

    issued_by_username = serializers.CharField(source='issued_by.username', read_only=True)

    class Meta:
        model = PrintJob
        fields = [
            'id', 'receipt_number', 'client', 'client_id', 'package', 'package_id',
            'total_amount', 'discount_amount', 'paid_amount', 'remaining_amount',
            'delivery_date', 'status', 'status_display', 'notes', 'design_file_info', 
            'financial_status', 'financial_status_display', 'issued_by',
            'issued_by_username', 'created_at', 'updated_at', 'payment_receipts', 'items',
            'initial_paid_amount', 'payment_method'
        ]
        read_only_fields = ['receipt_number', 'created_at', 'updated_at', 'issued_by', 'total_amount', 'paid_amount', 'remaining_amount']

    def create(self, validated_data):
        items_data = validated_data.pop('items', [])
        initial_paid_amount = validated_data.pop('initial_paid_amount', 0)
        payment_method = validated_data.pop('payment_method', 'cash')
        
        # 1. إنشاء طلب الطباعة
        print_job = PrintJob.objects.create(**validated_data)
        
        # 2. توليد رقم الإيصال
        if not print_job.receipt_number:
            now = timezone.now()
            print_job.receipt_number = f"PRN-{now.strftime('%Y%m%d%H%M%S')}-{print_job.id}"
            print_job.save(update_fields=['receipt_number'])

        # 3. إنشاء البنود (Items)
        for item_data in items_data:
            PrintJobItem.objects.create(print_job=print_job, **item_data)

        # 4. تحديث الإجمالي (باقة + أصناف)
        print_job.refresh_from_db()

        # 5. تسجيل الدفعة الأولى (الأتمتة المالية)
        if initial_paid_amount > 0:
            PaymentReceipt.objects.create(
                receipt_type='printing',
                printing=print_job,
                paid_amount=initial_paid_amount,
                total_amount=print_job.total_amount,
                payment_method=payment_method,
                issued_by=print_job.issued_by
            )
            print_job.refresh_from_db()

        # 6. تحديث الحالة المالية
        if print_job.total_amount > 0 and print_job.paid_amount >= print_job.total_amount:
            print_job.financial_status = 'completed'
        else:
            print_job.financial_status = 'incomplete'
        print_job.save(update_fields=['financial_status'])

        return print_job

    def update(self, instance, validated_data):
        items_data = validated_data.pop('items', None)

        # Update simple fields
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        
        # Handle nested items
        if items_data is not None:
            instance.items.all().delete() # Clear existing items
            for item_data in items_data:
                PrintJobItem.objects.create(print_job=instance, **item_data)

        # Update financial status after items are updated
        if instance.total_amount > 0 and instance.paid_amount >= instance.total_amount:
            instance.financial_status = 'completed'
        else:
            instance.financial_status = 'incomplete'

        instance.save() # Save to trigger financial_status update

        return instance

    def to_representation(self, instance):
        representation = super().to_representation(instance)
        if not representation.get('client'):
            representation['client'] = None
        return representation

# ===========================================================================
# 8. Photo Session Serializer (المُحدث)
# ===========================================================================
class PhotoSessionSerializer(serializers.ModelSerializer):
    client = ClientSerializer(read_only=True)
    client_id = serializers.PrimaryKeyRelatedField(queryset=Client.objects.all(), source='client', write_only=True)

    package = PhotographyPackageSerializer(read_only=True)
    package_id = serializers.PrimaryKeyRelatedField(queryset=PhotographyPackage.objects.all(), source='package', write_only=True, required=False, allow_null=True)

    photographer = PhotographerSerializer(read_only=True)
    photographer_id = serializers.PrimaryKeyRelatedField(queryset=Photographer.objects.all(), source='photographer', write_only=True, required=False, allow_null=True)

    items = SessionItemSerializer(many=True, required=False) # البنود الجديدة

    status_display = serializers.CharField(source='get_status_display', read_only=True)
    event_type_display = serializers.CharField(source='get_event_type_display', read_only=True)
    financial_status = serializers.CharField(source='get_financial_status_display', read_only=True)

    paid_amount = serializers.DecimalField(max_digits=10, decimal_places=2, read_only=True)
    initial_payment = serializers.DecimalField(max_digits=10, decimal_places=2, write_only=True, required=False)
    remaining_amount = serializers.DecimalField(max_digits=10, decimal_places=2, read_only=True)
    issued_by_username = serializers.CharField(source='issued_by.username', read_only=True)

    class Meta:
        model = PhotoSession
        fields = [
            'id', 'receipt_number', 'client', 'client_id', 'package', 'package_id',
            'photographer', 'photographer_id', 'items', 'session_date', 'session_time',
            'location', 'total_amount', 'discount_amount', 'discount_authorized_by',
            'paid_amount', 'initial_payment', 'remaining_amount',
            'status', 'status_display', 'notes',
            'event_type', 'event_type_display',
            'final_delivery_date',
            'num_digital_photos_delivered',
            'num_printed_photos_delivered',
            'photo_serial_number',
            'final_gallery_link',
            'financial_status',
            'agreement_notes',
            'digital_photos_delivered',
            'printed_photos_delivered', 'album_delivered', 'frame_delivered',
            'issued_by', 'issued_by_username', 'created_at', 'updated_at'
        ]
        read_only_fields = ['receipt_number', 'created_at', 'updated_at', 'issued_by', 'remaining_amount']

    def create(self, validated_data):
        items_data = validated_data.pop('items', [])
        initial_payment = validated_data.pop('initial_payment', 0)
        
        # إنشاء الجلسة
        photo_session = PhotoSession.objects.create(**validated_data)

        # إنشاء البنود المرتبطة
        for item_data in items_data:
            SessionItem.objects.create(photo_session=photo_session, **item_data)

        # معالجة الدفعة الأولية
        if initial_payment and initial_payment > 0:
            payment_method_for_receipt = self.context['request'].data.get('payment_method', 'cash')
            PaymentReceipt.objects.create(
                receipt_type='photography',
                photography_session=photo_session,
                paid_amount=initial_payment,
                total_amount=initial_payment,
                payment_method=payment_method_for_receipt,
                notes=_('Initial payment for photo session.'),
                issued_by=photo_session.issued_by
            )
        
        photo_session.update_financial_status()
        return photo_session

    def to_representation(self, instance):
        representation = super().to_representation(instance)
        if not representation.get('client'): representation['client'] = None
        if not representation.get('package'): representation['package'] = None
        if not representation.get('photographer'): representation['photographer'] = None
        return representation


# ===========================================================================
# 9. Notification Serializer
# ===========================================================================
class AlertSerializer(serializers.ModelSerializer):
    user_username = serializers.CharField(source='user.username', read_only=True)

    derived_status_category = serializers.SerializerMethodField()
    client_name = serializers.SerializerMethodField()
    next_action_status = serializers.SerializerMethodField()
    job_type_display = serializers.SerializerMethodField()
    receipt_number = serializers.SerializerMethodField()
    final_gallery_link = serializers.SerializerMethodField()

    class Meta:
        model = Alert
        fields = [
            'id', 'message', 'alert_type', 'is_read',
            'created_at', 'user', 'user_username',
            'derived_status_category', 'client_name', 'next_action_status', 'job_type_display', 'receipt_number',
            'photo_session', 'print_job', 'final_gallery_link'
        ]
        read_only_fields = [
            'id', 'message', 'alert_type', 'created_at', 'user', 'user_username',
            'derived_status_category', 'client_name', 'next_action_status', 'job_type_display', 'receipt_number',
            'photo_session', 'print_job', 'final_gallery_link'
        ]

    def get_final_gallery_link(self, obj):
        if obj.photo_session:
            return obj.photo_session.final_gallery_link
        return None

    def get_receipt_number(self, obj):
        if obj.print_job:
            return obj.print_job.receipt_number
        elif obj.photo_session:
            return obj.photo_session.receipt_number
        return None

    def get_derived_status_category(self, obj):
        # منطق بسيط لتصنيف الحالة
        if obj.print_job:
            return 'print'
        elif obj.photo_session:
            return 'photo'
        return 'general'



    def get_next_action_status(self, obj):
        if obj.print_job:
            return obj.print_job.get_status_display()
        elif obj.photo_session:
            return obj.photo_session.get_status_display()
        return "Unknown"

    def get_job_type_display(self, obj):
        if obj.print_job:
            return "طباعة"
        elif obj.photo_session:
            return "تصوير"
        return "غير محدد"

    def get_client_name(self, obj):
        if obj.print_job and obj.print_job.client:
            print(f"Alert {obj.id}: PrintJob Client Name: {obj.print_job.client.name}")
            return obj.print_job.client.name
        elif obj.photo_session and obj.photo_session.client:
            print(f"Alert {obj.id}: PhotoSession Client Name: {obj.photo_session.client.name}")
            return obj.photo_session.client.name
        print(f"Alert {obj.id}: No related job/session or client for client name.")
        return None

class ExpenseSerializer(serializers.ModelSerializer):
    user_username = serializers.CharField(source='user.username', read_only=True)
    
    class Meta:
        model = Expense
        fields = ['id', 'amount', 'reason', 'payment_method', 'user', 'user_username', 'created_at']
        read_only_fields = ['user', 'created_at']

    def get_next_action_status(self, obj):
        if obj.print_job:
            status_display = obj.print_job.get_status_display()
            print(f"Alert {obj.id}: PrintJob Next Action Status: {status_display}")
            return status_display
        elif obj.photo_session:
            status_display = obj.photo_session.get_status_display()
            print(f"Alert {obj.id}: PhotoSession Next Action Status: {status_display}")
            return status_display
        print(f"Alert {obj.id}: No related job/session for next action status.")
        return "Status Unknown"

    def get_job_type_display(self, obj):
        if obj.print_job:
            item_print_types = [item.print_type for item in obj.print_job.items.all()]
            display = ", ".join(item_print_types) if item_print_types else "Print Job"
            print(f"Alert {obj.id}: PrintJob Type Display: {display}")
            return display
        elif obj.photo_session:
            # Ensure package exists before trying to access its name
            package_name = obj.photo_session.package.name if obj.photo_session.package else None
            display = obj.photo_session.get_event_type_display() or package_name or "Photo Session"
            print(f"Alert {obj.id}: PhotoSession Type Display: {display}")
            return display
        print(f"Alert {obj.id}: No related job/session for job type display.")
        return "N/A"

    def get_derived_status_category(self, obj):
        today = timezone.localdate()

        if obj.photo_session:
            target_date = obj.photo_session.session_date
            if target_date == today:
                return 'today'
            elif target_date > today:
                return 'upcoming'
            else:
                return 'late'
        elif obj.print_job:
            target_date = obj.print_job.delivery_date
            if target_date == today:
                return 'today'
            elif target_date > today:
                return 'upcoming'
            else:
                return 'late'
        return 'other'
