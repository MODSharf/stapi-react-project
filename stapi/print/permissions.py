from rest_framework import permissions

class CanChangeUserPermissions(permissions.BasePermission):
    """
    Custom permission to only allow users with the 'change_user_permissions' permission to edit roles.
    """

    def has_permission(self, request, view):
        # Read permissions are allowed to any authenticated user, so we'll always allow GET, HEAD or OPTIONS requests.
        if request.method in permissions.SAFE_METHODS:
            return True

        # Write permissions are only allowed to users with the 'change_user_permissions' permission.
        return request.user.has_perm('print.change_user_permissions')

class CanViewObjectList(permissions.BasePermission):
    """
    Custom permission to check for view_<model_name> permission for list views.
    """
    def has_permission(self, request, view):
        # Allow if it's not a list action or if the user has the specific view permission
        if view.action == 'list' or view.action == 'retrieve':
            model_name = view.queryset.model._meta.model_name
            app_label = view.queryset.model._meta.app_label
            permission_codename = f'{app_label}.view_{model_name}'
            return request.user.has_perm(permission_codename)
        return True # Allow other actions to be handled by other permissions
