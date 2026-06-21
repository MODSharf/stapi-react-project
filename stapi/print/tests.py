from django.test import TestCase
from django.contrib.auth.models import User, Permission
from rest_framework.test import APIClient
from rest_framework import status
from .models import Role, PhotographyPackage, Photographer, Profile, Client, PrintJob, PrintJobItem, PhotoSession

class PermissionTests(TestCase):
    def setUp(self):
        self.client = APIClient()

        # Create roles
        self.manager_role, _ = Role.objects.get_or_create(name='manager')
        self.receptionist_role, _ = Role.objects.get_or_create(name='receptionist')
        self.printer_role, _ = Role.objects.get_or_create(name='printer')
        self.photographer_role, _ = Role.objects.get_or_create(name='photographer')

        # Create users
        self.admin_user = User.objects.create_superuser('admin', 'admin@example.com', 'adminpassword')
        self.manager_user = User.objects.create_user('manager', 'manager@example.com', 'managerpassword')
        self.receptionist_user = User.objects.create_user('receptionist', 'receptionist@example.com', 'receptionistpassword')
        self.regular_user = User.objects.create_user('regular', 'regular@example.com', 'regularpassword')

        # Assign roles to profiles
        admin_profile, _ = Profile.objects.get_or_create(user=self.admin_user)
        admin_profile.roles.set([self.manager_role]) # Admin also has manager role for testing

        manager_profile, _ = Profile.objects.get_or_create(user=self.manager_user)
        manager_profile.roles.set([self.manager_role])

        receptionist_profile, _ = Profile.objects.get_or_create(user=self.receptionist_user)
        receptionist_profile.roles.set([self.receptionist_role])

        regular_profile, _ = Profile.objects.get_or_create(user=self.regular_user) # No specific role

        self.admin_user.refresh_from_db()
        self.manager_user.refresh_from_db()
        self.receptionist_user.refresh_from_db()
        self.regular_user.refresh_from_db()

        # Assign roles to profiles
        Profile.objects.create(user=self.admin_user).roles.set([self.manager_role]) # Admin also has manager role for testing
        Profile.objects.create(user=self.manager_user).roles.set([self.manager_role])
        Profile.objects.create(user=self.receptionist_user).roles.set([self.receptionist_role])
        Profile.objects.create(user=self.regular_user) # No specific role

        # Grant necessary permissions to manager_role for testing
        # PhotographyPackage permissions
        self.manager_role.permissions.add(Permission.objects.get(codename='add_photographypackage', content_type__app_label='print'))
        self.manager_role.permissions.add(Permission.objects.get(codename='change_photographypackage', content_type__app_label='print'))
        self.manager_role.permissions.add(Permission.objects.get(codename='delete_photographypackage', content_type__app_label='print'))
        self.manager_role.permissions.add(Permission.objects.get(codename='view_photographypackage', content_type__app_label='print'))

        # Photographer permissions
        self.manager_role.permissions.add(Permission.objects.get(codename='add_photographer', content_type__app_label='print'))
        self.manager_role.permissions.add(Permission.objects.get(codename='change_photographer', content_type__app_label='print'))
        self.manager_role.permissions.add(Permission.objects.get(codename='delete_photographer', content_type__app_label='print'))
        self.manager_role.permissions.add(Permission.objects.get(codename='view_photographer', content_type__app_label='print'))

        # User permissions
        self.manager_role.permissions.add(Permission.objects.get(codename='add_user', content_type__app_label='auth'))
        self.manager_role.permissions.add(Permission.objects.get(codename='change_user', content_type__app_label='auth'))
        self.manager_role.permissions.add(Permission.objects.get(codename='delete_user', content_type__app_label='auth'))
        self.manager_role.permissions.add(Permission.objects.get(codename='view_user', content_type__app_label='auth'))
        self.manager_role.permissions.add(Permission.objects.get(codename='view_user_list', content_type__app_label='print'))
        self.manager_role.permissions.add(Permission.objects.get(codename='change_user_roles', content_type__app_label='print'))

        # PrintJob permissions
        self.manager_role.permissions.add(Permission.objects.get(codename='add_printjob', content_type__app_label='print'))
        self.manager_role.permissions.add(Permission.objects.get(codename='change_printjob', content_type__app_label='print'))
        self.manager_role.permissions.add(Permission.objects.get(codename='delete_printjob', content_type__app_label='print'))
        self.manager_role.permissions.add(Permission.objects.get(codename='view_printjob', content_type__app_label='print'))

        # PhotoSession permissions
        self.manager_role.permissions.add(Permission.objects.get(codename='add_photosession', content_type__app_label='print'))
        self.manager_role.permissions.add(Permission.objects.get(codename='change_photosession', content_type__app_label='print'))
        self.manager_role.permissions.add(Permission.objects.get(codename='delete_photosession', content_type__app_label='print'))
        self.manager_role.permissions.add(Permission.objects.get(codename='view_photosession', content_type__app_label='print'))

        self.admin_user.refresh_from_db()
        self.manager_user.refresh_from_db()

        # Create some test data
        self.package = PhotographyPackage.objects.create(name='Basic Package', price=100.00)
        self.photographer = Photographer.objects.create(name='John Doe')
        self.client_obj = Client.objects.create(name='Test Client', phone='12345')

        # Create some test data
        self.package = PhotographyPackage.objects.create(name='Basic Package', price=100.00)
        self.photographer = Photographer.objects.create(name='John Doe')
        self.client_obj = Client.objects.create(name='Test Client', phone='12345')

    def get_jwt_token(self, username, password):
        response = self.client.post('/api/token/', {'username': username, 'password': password}, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        return response.data['access']

    def authenticate_client(self, username, password):
        token = self.get_jwt_token(username, password)
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + token)

    def test_photography_package_list_access(self):
        # Admin/Manager should see all packages
        self.authenticate_client(username='admin', password='adminpassword')
        response = self.client.get('/api/photographypackages/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.authenticate_client(username='manager', password='managerpassword')
        response = self.client.get('/api/photographypackages/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        # Receptionist/Regular user should not see packages (or see empty list)
        self.authenticate_client(username='receptionist', password='receptionistpassword')
        response = self.client.get('/api/photographypackages/')
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

        self.authenticate_client(username='regular', password='regularpassword')
        response = self.client.get('/api/photographypackages/')
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_photographer_list_access(self):
        # Admin/Manager should see all photographers
        self.authenticate_client(username='admin', password='adminpassword')
        response = self.client.get('/api/photographers/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.authenticate_client(username='manager', password='managerpassword')
        response = self.client.get('/api/photographers/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        # Receptionist/Regular user should not see photographers (or see empty list)
        self.authenticate_client(username='receptionist', password='receptionistpassword')
        response = self.client.get('/api/photographers/')
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

        self.authenticate_client(username='regular', password='regularpassword')
        response = self.client.get('/api/photographers/')
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_user_viewset_access(self):
        # Admin/Manager should see all users
        self.authenticate_client(username='admin', password='adminpassword')
        response = self.client.get('/api/users/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.authenticate_client(username='manager', password='managerpassword')
        response = self.client.get('/api/users/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        # Regular user should only see their own user data
        self.authenticate_client(username='regular', password='regularpassword')
        response = self.client.get('/api/users/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data['results']), 1)
        self.assertEqual(response.data['results'][0]['username'], self.regular_user.username)

    def test_print_job_list_access(self):
        # All authenticated users should see all print jobs (IsAuthenticated)
        self.authenticate_client(username='admin', password='adminpassword')
        response = self.client.get('/api/printjobs/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.authenticate_client(username='manager', password='managerpassword')
        response = self.client.get('/api/printjobs/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.authenticate_client(username='receptionist', password='receptionistpassword')
        response = self.client.get('/api/printjobs/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.authenticate_client(username='regular', password='regularpassword')
        response = self.client.get('/api/printjobs/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_photo_session_list_access(self):
        # All authenticated users should see all photo sessions (IsAuthenticated)
        self.authenticate_client(username='admin', password='adminpassword')
        response = self.client.get('/api/photosessions/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.authenticate_client(username='manager', password='managerpassword')
        response = self.client.get('/api/photosessions/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.authenticate_client(username='receptionist', password='receptionistpassword')
        response = self.client.get('/api/photosessions/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.authenticate_client(username='regular', password='regularpassword')
        response = self.client.get('/api/photosessions/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_photography_package_create_update_delete(self):
        # Manager can create a package
        self.authenticate_client(username='manager', password='managerpassword')
        data = {'name': 'New Package', 'price': 200.00}
        response = self.client.post('/api/photographypackages/', data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        package_id = response.data['id']

        # Manager can update a package
        updated_data = {'name': 'Updated Package', 'price': 250.00}
        response = self.client.put(f'/api/photographypackages/{package_id}/', updated_data)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['name'], 'Updated Package')

        # Manager can delete a package
        response = self.client.delete(f'/api/photographypackages/{package_id}/')
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)

        # Receptionist cannot create a package
        self.authenticate_client(username='receptionist', password='receptionistpassword')
        response = self.client.post('/api/photographypackages/', data)
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_photographer_create_update_delete(self):
        # Manager can create a photographer
        self.authenticate_client(username='manager', password='managerpassword')
        data = {'name': 'New Photographer', 'phone': '1234567890', 'email': 'new@example.com'}
        response = self.client.post('/api/photographers/', data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        photographer_id = response.data['id']

        # Manager can update a photographer
        updated_data = {'name': 'Updated Photographer', 'phone': '0987654321'}
        response = self.client.put(f'/api/photographers/{photographer_id}/', updated_data)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['name'], 'Updated Photographer')

        # Manager can delete a photographer
        response = self.client.delete(f'/api/photographers/{photographer_id}/')
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)

        # Receptionist cannot create a photographer
        self.authenticate_client(username='receptionist', password='receptionistpassword')
        response = self.client.post('/api/photographers/', data)
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_user_create_update_delete(self):
        # Manager can create a user
        self.authenticate_client(username='manager', password='managerpassword')
        user_data = {
            'username': 'testuser',
            'email': 'test@example.com',
            'password': 'testpassword',
            'first_name': 'Test',
            'last_name': 'User',
            'roles': [self.receptionist_role.name] # Assign a role by name
        }
        response = self.client.post('/api/users/', user_data, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        user_id = response.data['id']

        # Manager can update a user
        updated_user_data = {'first_name': 'UpdatedTest'}
        response = self.client.patch(f'/api/users/{user_id}/', updated_user_data, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['first_name'], 'UpdatedTest')

        # Manager can delete a user
        response = self.client.delete(f'/api/users/{user_id}/')
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)

        # Regular user cannot create a user
        self.authenticate_client(username='regular', password='regularpassword')
        response = self.client.post('/api/users/', user_data, format='json')
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_print_job_create_update_delete(self):
        # Manager can create a print job
        self.authenticate_client(username='manager', password='managerpassword')
        job_data = {
            'client_id': self.client_obj.id,
            'delivery_date': '2025-12-31',
            'status': 'pending',
            'notes': 'Test print job',
            'paid_amount': 50.00, # Include paid_amount for initial payment
            'items': [
                {'description': 'Business Cards', 'print_type': 'digital', 'size': 'custom', 'material': 'paper', 'quantity': 500, 'unit_price': 0.10}
            ]
        }
        response = self.client.post('/api/printjobs/', job_data, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        job_id = response.data['id']

        # Manager can update a print job
        updated_job_data = {'status': 'in_printing', 'notes': 'Updated notes'}
        response = self.client.patch(f'/api/printjobs/{job_id}/', updated_job_data, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['status'], 'in_printing')

        # Manager can delete a print job
        response = self.client.delete(f'/api/printjobs/{job_id}/')
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)

        # Receptionist can create a print job
        self.authenticate_client(username='receptionist', password='receptionistpassword')
        response = self.client.post('/api/printjobs/', job_data, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        receptionist_job_id = response.data['id']

        # Receptionist can update their own print job
        receptionist_updated_data = {'notes': 'Receptionist updated notes'}
        response = self.client.patch(f'/api/printjobs/{receptionist_job_id}/', receptionist_updated_data, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['notes'], 'Receptionist updated notes')

        # Receptionist cannot delete a print job
        response = self.client.delete(f'/api/printjobs/{receptionist_job_id}/')
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

        # Regular user cannot create a print job
        self.authenticate_client(username='regular', password='regularpassword')
        response = self.client.post('/api/printjobs/', job_data, format='json')
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_photo_session_create_update_delete(self):
        # Manager can create a photo session
        self.authenticate_client(username='manager', password='managerpassword')
        session_data = {
            'client_id': self.client_obj.id,
            'package_id': self.package.id,
            'photographer_id': self.photographer.id,
            'session_date': '2025-12-25',
            'session_time': '10:00:00',
            'event_type': 'wedding',
            'total_amount': 500.00,
            'paid_amount': 200.00, # Include paid_amount for initial payment
            'status': 'scheduled',
            'notes': 'Wedding session',
        }
        response = self.client.post('/api/photosessions/', session_data, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        session_id = response.data['id']

        # Manager can update a photo session
        updated_session_data = {'status': 'in_shooting'}
        response = self.client.patch(f'/api/photosessions/{session_id}/', updated_session_data, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['status'], 'in_shooting')

        # Manager can delete a photo session
        response = self.client.delete(f'/api/photosessions/{session_id}/')
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)

        # Receptionist can create a photo session
        self.authenticate_client(username='receptionist', password='receptionistpassword')
        response = self.client.post('/api/photosessions/', session_data, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        receptionist_session_id = response.data['id']

        # Receptionist can update their own photo session
        receptionist_updated_data = {'notes': 'Receptionist updated session notes'}
        response = self.client.patch(f'/api/photosessions/{receptionist_session_id}/', receptionist_updated_data, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['notes'], 'Receptionist updated session notes')

        # Receptionist cannot delete a photo session
        response = self.client.delete(f'/api/photosessions/{receptionist_session_id}/')
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

        # Regular user cannot create a photo session
        self.authenticate_client(username='regular', password='regularpassword')
        response = self.client.post('/api/photosessions/', session_data, format='json')
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
