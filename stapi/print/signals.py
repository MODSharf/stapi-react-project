from django.db.models.signals import post_save
from django.dispatch import receiver
from django.utils import timezone
from django.utils.translation import gettext_lazy as _ # Import for translatable strings
from django.contrib.auth.models import Group # Import Group model
from .models import PrintJob, PhotoSession, Alert, Role, Profile # Import Role and Profile

@receiver(post_save, sender=PrintJob)
def handle_print_job_delivered(sender, instance, created, **kwargs):
    if not created and instance.status == 'delivered':
        # Find related alerts and delete them
        Alert.objects.filter(print_job=instance).delete()

@receiver(post_save, sender=PhotoSession)
def handle_photo_session_delivered(sender, instance, created, **kwargs):
    if not created and instance.status == 'delivered':
        # Find related alerts and delete them
        Alert.objects.filter(photo_session=instance).delete()

@receiver(post_save, sender=PhotoSession)
def manage_photo_session_alerts(sender, instance, created, **kwargs):
    # Get the old instance to compare status if not a new object
    old_instance = None
    if not created:
        try:
            old_instance = sender.objects.get(pk=instance.pk)
        except sender.DoesNotExist:
            pass # Should not happen if not created

    # --- Logic for Status Change Alerts ---
    # Only execute if not a new object and status has changed
    if not created and old_instance and instance.status != old_instance.status:
        # Mark existing alerts for this photo session as read
        Alert.objects.filter(photo_session=instance, is_read=False).update(is_read=True)

        # Define roles for different statuses
        editor_role = None
        photographer_role = None
        printer_role = None
        manager_role = None
        try:
            editor_role = Role.objects.get(name='editor')
            print(f"Signal: Editor role retrieved: {editor_role.name}")
        except Role.DoesNotExist:
            print("Signal: Editor role 'editor' not found in database.")
            pass
        try:
            photographer_role = Role.objects.get(name='photographer')
            print(f"Signal: Photographer role retrieved: {photographer_role.name}")
        except Role.DoesNotExist:
            print("Signal: Photographer role 'photographer' not found in database.")
            pass
        try:
            printer_role = Role.objects.get(name='printer')
            print(f"Signal: Printer role retrieved: {printer_role.name}")
        except Role.DoesNotExist:
            print("Signal: Printer role 'printer' not found in database.")
            pass
        try:
            manager_role = Role.objects.get(name='manager')
            print(f"Signal: Manager role retrieved: {manager_role.name}")
        except Role.DoesNotExist:
            print("Signal: Manager role 'manager' not found in database.")
            pass

        # Create new alerts based on the new status
        new_status_display = instance.get_status_display()
        message = _("حالة جلسة التصوير للعميل {client_name} برقم إيصال {receipt_number} تغيرت إلى {new_status_display}.").format(
            client_name=instance.client.name,
            receipt_number=instance.receipt_number,
            new_status_display=new_status_display
        )

        if instance.status == 'scheduled':
            # Alert photographer and manager for new schedule
            if photographer_role:
                alert = Alert.objects.create(alert_type='new_job', message=message, photo_session=instance)
                alert.roles.set([photographer_role])
            if manager_role:
                alert = Alert.objects.create(alert_type='new_job', message=message, photo_session=instance)
                alert.roles.set([manager_role])
        elif instance.status == 'in_shooting':
            # Alert photographer and manager that shooting has started
            if photographer_role:
                alert = Alert.objects.create(alert_type='new_job', message=message, photo_session=instance)
                alert.roles.set([photographer_role])
            if manager_role:
                alert = Alert.objects.create(alert_type='new_job', message=message, photo_session=instance)
                alert.roles.set([manager_role])
        elif instance.status == 'in_editing':
            print(f"Signal: PhotoSession {instance.id} status changed to in_editing. Creating alerts...")
            # Alert editor and manager
            if editor_role:
                alert = Alert.objects.create(alert_type='new_job', message=message, photo_session=instance)
                alert.roles.set([editor_role])
                print(f"Signal: Created Alert {alert.id} for editor role for PhotoSession {instance.id}. Roles assigned: {list(alert.roles.all())}")
            else:
                print(f"Signal: Editor role not found for PhotoSession {instance.id}. Cannot create alert for editor.")
            if manager_role:
                alert = Alert.objects.create(alert_type='new_job', message=message, photo_session=instance)
                alert.roles.set([manager_role])
                print(f"Signal: Created Alert {alert.id} for manager role for PhotoSession {instance.id}. Roles assigned: {list(alert.roles.all())}")
            else:
                print(f"Signal: Manager role not found for PhotoSession {instance.id}. Cannot create alert for manager.")
        elif instance.status == 'in_printing':
            # Alert printer and manager
            if printer_role:
                alert = Alert.objects.create(alert_type='new_job', message=message, photo_session=instance)
                alert.roles.set([printer_role])
            if manager_role:
                alert = Alert.objects.create(alert_type='new_job', message=message, photo_session=instance)
                alert.roles.set([manager_role])
            if manager_role:
                alert = Alert.objects.create(alert_type='new_job', message=message, photo_session=instance)
                alert.roles.set([manager_role])
        elif instance.status == 'ready_for_delivery':
            # Alert manager and possibly client-facing roles
            if manager_role:
                alert = Alert.objects.create(alert_type='new_job', message=message, photo_session=instance)
                alert.roles.set([manager_role])
        # No alert needed for 'delivered' as handle_photo_session_delivered marks as read

@receiver(post_save, sender=PrintJob)
def manage_print_job_alerts(sender, instance, created, **kwargs):
    # Get the old instance to compare status if not a new object
    old_instance = None
    if not created:
        try:
            old_instance = sender.objects.get(pk=instance.pk)
        except sender.DoesNotExist:
            pass # Should not happen if not created

    # --- Logic for New Print Job Alert ---
    if created:
        message = _("طلب طباعة جديد تم إنشاؤه للعميل {client_name} برقم إيصال {receipt_number}.").format(
            client_name=instance.client.name,
            receipt_number=instance.receipt_number
        )

        manager_alert_needed = True

        # Create alert for the user who created the job, if they exist
        if instance.issued_by:
            Alert.objects.create(
                alert_type='new_job',
                message=message,
                user=instance.issued_by,
                print_job=instance
            )
            # If the creator is a manager, no need for a separate manager alert
            if hasattr(instance.issued_by, 'profile') and instance.issued_by.profile.roles.filter(name='manager').exists():
                manager_alert_needed = False

        # Create a separate alert for the Manager role if the creator is not a manager
        if manager_alert_needed:
            try:
                manager_role = Role.objects.get(name='manager')
                alert_for_manager = Alert.objects.create(
                    alert_type='new_job',
                    message=message,
                    print_job=instance
                )
                alert_for_manager.roles.set([manager_role])
            except Role.DoesNotExist:
                pass # Manager role not found

    # --- Logic for Status Change Alerts ---
    if not created and old_instance and instance.status != old_instance.status:
        # Mark existing alerts for this print job as read
        Alert.objects.filter(print_job=instance, is_read=False).update(is_read=True)

        # Define roles for different statuses
        designer_role = None # Assuming a designer role might exist for 'pending'
        printer_role = None
        manager_role = None
        try:
            designer_role = Role.objects.get(name='designer') # Example role
            printer_role = Role.objects.get(name='printer')
            manager_role = Role.objects.get(name='manager')
        except Role.DoesNotExist:
            pass # Handle cases where roles might not exist

        # Create new alerts based on the new status
        new_status_display = instance.get_status_display()
        message = _("حالة طلب الطباعة للعميل {client_name} برقم إيصال {receipt_number} تغيرت إلى {new_status_display}.").format(
            client_name=instance.client.name,
            receipt_number=instance.receipt_number,
            new_status_display=new_status_display
        )

        if instance.status == 'pending':
            # Alert designer and manager for new job
            if designer_role:
                alert = Alert.objects.create(alert_type='new_job', message=message, print_job=instance)
                alert.roles.set([designer_role])
            if manager_role:
                alert = Alert.objects.create(alert_type='new_job', message=message, print_job=instance)
                alert.roles.set([manager_role])
        elif instance.status == 'in_printing':
            # Alert printer and manager
            if printer_role:
                alert = Alert.objects.create(alert_type='new_job', message=message, print_job=instance)
                alert.roles.set([printer_role])
            if manager_role:
                alert = Alert.objects.create(alert_type='new_job', message=message, print_job=instance)
                alert.roles.set([manager_role])
        elif instance.status == 'in_packaging':
            # Alert manager
            if manager_role:
                alert = Alert.objects.create(alert_type='new_job', message=message, print_job=instance)
                alert.roles.set([manager_role])
            if manager_role:
                alert = Alert.objects.create(alert_type='new_job', message=message, print_job=instance)
                alert.roles.set([manager_role])
        elif instance.status == 'ready_for_delivery':
            # Alert manager and possibly client-facing roles
            if manager_role:
                alert = Alert.objects.create(alert_type='new_job', message=message, print_job=instance)
                alert.roles.set([manager_role])
        # No alert needed for 'delivered' as handle_print_job_delivered marks as read

from django.db.models.signals import m2m_changed
from django.contrib.auth.models import User, Group, Permission

@receiver(m2m_changed, sender=Group.permissions.through)
def sync_user_permissions_from_group(sender, instance, action, **kwargs):
    """
    Signal handler to sync user permissions when a group's permissions change.
    """
    if action in ["post_add", "post_remove", "post_clear"]:
        group = instance
        try:
            # Find the corresponding Role
            role = Role.objects.get(name=group.name)
        except Role.DoesNotExist:
            return # If no matching role, do nothing

        # Get all users associated with this role
        users_in_role = User.objects.filter(profile__roles=role)

        for user in users_in_role:
            # Get all roles for the user
            user_roles = user.profile.roles.all()
            role_names = [r.name for r in user_roles]
            
            # Get all groups corresponding to the user's roles
            user_groups = Group.objects.filter(name__in=role_names)
            
            # Collect all permissions from these groups
            all_permissions = Permission.objects.filter(group__in=user_groups).distinct()
            
            # Sync the user's permissions