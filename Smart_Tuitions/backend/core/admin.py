from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from .models import User, Subject, Class, Attendance, Doubt, StudyMaterial, LeaveRequest, StudentEnrollment, Notification

# Custom User Admin
@admin.register(User)
class CustomUserAdmin(UserAdmin):
    list_display = ('username', 'email', 'first_name', 'last_name', 'role', 'is_active', 'date_joined')
    list_filter = ('role', 'is_active', 'is_staff', 'date_joined')
    search_fields = ('username', 'email', 'first_name', 'last_name')
    ordering = ('-date_joined',)
    
    fieldsets = UserAdmin.fieldsets + (
        ('Additional Info', {
            'fields': ('role', 'phone_number', 'address', 'date_of_birth')
        }),
        ('Student Info', {
            'fields': ('student_class', 'student_subject'),
            'classes': ('collapse',)
        }),
        ('Tutor Info', {
            'fields': ('qualification', 'tutor_classes', 'tutor_subjects'),
            'classes': ('collapse',)
        }),
        ('Parent Info', {
            'fields': ('parent_student_name',),
            'classes': ('collapse',)
        }),
    )

@admin.register(Subject)
class SubjectAdmin(admin.ModelAdmin):
    list_display = ('name', 'description', 'created_at')
    search_fields = ('name', 'description')
    ordering = ('name',)

@admin.register(Class)
class ClassAdmin(admin.ModelAdmin):
    list_display = ('name', 'tutor', 'get_subjects_display', 'class_name', 'day_of_week', 'start_time', 'end_time')
    list_filter = ('day_of_week', 'tutor', 'subjects')
    search_fields = ('name', 'tutor__username', 'subject', 'class_name')
    filter_horizontal = ('subjects', 'students')
    ordering = ('day_of_week', 'start_time')

@admin.register(Attendance)
class AttendanceAdmin(admin.ModelAdmin):
    list_display = ('student', 'class_session', 'date', 'is_present', 'marked_by')
    list_filter = ('is_present', 'date', 'class_session')
    search_fields = ('student__username', 'class_session__name')
    ordering = ('-date',)

@admin.register(Doubt)
class DoubtAdmin(admin.ModelAdmin):
    list_display = ('student', 'subject_text', 'class_group_text', 'is_resolved', 'created_at')
    list_filter = ('is_resolved', 'created_at', 'subject_text')
    search_fields = ('student__username', 'question', 'subject_text', 'class_group_text')
    filter_horizontal = ('related_materials',)
    ordering = ('-created_at',)

@admin.register(StudyMaterial)
class StudyMaterialAdmin(admin.ModelAdmin):
    list_display = ('title', 'tutor', 'subject', 'class_name', 'uploaded_at')
    list_filter = ('subject', 'class_name', 'tutor', 'uploaded_at')
    search_fields = ('title', 'tutor__username', 'subject', 'class_name')
    ordering = ('-uploaded_at',)

@admin.register(LeaveRequest)
class LeaveRequestAdmin(admin.ModelAdmin):
    list_display = ('student', 'class_session', 'start_date', 'end_date', 'status', 'created_at')
    list_filter = ('status', 'start_date', 'end_date', 'created_at')
    search_fields = ('student__username', 'class_session__name', 'reason')
    ordering = ('-created_at',)

@admin.register(StudentEnrollment)
class StudentEnrollmentAdmin(admin.ModelAdmin):
    list_display = ('student', 'subject', 'enrolled_at')
    list_filter = ('subject', 'enrolled_at')
    search_fields = ('student__username', 'subject__name')
    ordering = ('-enrolled_at',)

@admin.register(Notification)
class NotificationAdmin(admin.ModelAdmin):
    list_display = ('title', 'recipient', 'notification_type', 'is_read', 'created_at')
    list_filter = ('notification_type', 'is_read', 'created_at')
    search_fields = ('title', 'message', 'recipient__username', 'sender__username')
    ordering = ('-created_at',)
    readonly_fields = ('created_at',)
