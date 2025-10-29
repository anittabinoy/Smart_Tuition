from django.urls import path
from . import views

urlpatterns = [
    path('', views.api_root, name='api_root'),
    path('csrf-token/', views.get_csrf_token, name='get_csrf_token'),
    path('register/', views.register, name='register'),
    path('login/', views.login_view, name='login'),
    path('logout/', views.logout_view, name='logout'),
    path('profile/', views.user_profile, name='user_profile'),
    path('check-auth/', views.check_auth, name='check_auth'),
    # Tutor endpoints
    path('tutor/dashboard/', views.teacher_dashboard, name='teacher_dashboard'),
    path('tutor/classes/', views.tutor_classes, name='tutor_classes'),
    path('tutor/classes/<int:class_id>/', views.tutor_class_detail, name='tutor_class_detail'),
           path('tutor/materials/', views.tutor_materials, name='tutor_materials'),
           path('tutor/materials/upload/', views.upload_study_material, name='upload_study_material'),
           path('tutor/materials/<int:material_id>/', views.tutor_material_detail, name='tutor_material_detail'),
    path('tutor/materials/<int:material_id>/regenerate-summary/', views.regenerate_material_summary, name='regenerate_material_summary'),
    path('tutor/leave-requests/', views.tutor_leave_requests, name='tutor_leave_requests'),
    path('tutor/leave-requests/<int:request_id>/approve/', views.approve_leave_request, name='approve_leave_request'),
    path('tutor/leave-requests/<int:request_id>/reject/', views.reject_leave_request, name='reject_leave_request'),
    path('tutor/attendance/', views.tutor_attendance, name='tutor_attendance'),
    path('tutor/classes/<int:class_id>/students/', views.tutor_class_students, name='tutor_class_students'),
    # Enhanced attendance endpoints
    path('tutor/classes-for-attendance/', views.tutor_classes_for_attendance, name='tutor_classes_for_attendance'),
    path('tutor/classes/<int:class_id>/students-for-attendance/', views.class_students_for_attendance, name='class_students_for_attendance'),
    path('tutor/classes/<int:class_id>/available-dates/', views.class_available_dates, name='class_available_dates'),
    path('tutor/mark-attendance/', views.mark_class_attendance, name='mark_class_attendance'),
    # Student endpoints
    path('student/schedules/', views.student_schedules, name='student_schedules'),
    path('student/materials/', views.student_materials, name='student_materials'),
    path('student/materials/<int:material_id>/download/', views.download_material, name='download_material'),
    path('student/leave/', views.student_leave_request, name='student_leave'),
    path('student/leave/submit/', views.submit_leave_request, name='submit_leave_request'),
    path('student/enrolled-classes/', views.student_enrolled_classes, name='student_enrolled_classes'),
    path('student/summarize/', views.summarize_text, name='summarize_text'),
    path('student/doubts/', views.student_doubts, name='student_doubts'),
    path('student/doubts/submit/', views.submit_doubt, name='submit_doubt'),
    path('student/doubts/resolve/', views.resolve_doubt_ai, name='resolve_doubt_ai'),
    path('student/resolve-doubt/', views.resolve_doubt, name='resolve_doubt'),
    path('student/enrollments/', views.student_enrollments, name='student_enrollments'),
    path('student/enrollments/create/', views.create_enrollment, name='create_enrollment'),
    path('student/enrollments/<int:enrollment_id>/', views.student_enrollment_detail, name='student_enrollment_detail'),
    path('student/enrollments/<int:enrollment_id>/delete/', views.delete_enrollment, name='delete_enrollment'),
    # Notification endpoints
    path('notifications/', views.notifications, name='notifications'),
    path('notifications/<int:notification_id>/read/', views.mark_notification_read, name='mark_notification_read'),
    # Subject endpoints
    path('subjects/', views.subjects_list, name='subjects_list'),
    # Test endpoint
    path('test-upload/', views.test_upload, name='test_upload'),
]
