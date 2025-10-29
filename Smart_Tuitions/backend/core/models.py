from django.contrib.auth.models import AbstractUser
from django.db import models

class Subject(models.Model):
    name = models.CharField(max_length=100, unique=True)
    description = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    
    def __str__(self):
        return self.name

class User(AbstractUser):
    ROLE_CHOICES = [
        ('student', 'Student'),
        ('tutor', 'Tutor'),
        ('parent', 'Parent'),
    ]
    
    role = models.CharField(max_length=10, choices=ROLE_CHOICES, default='student')
    phone_number = models.CharField(max_length=15, blank=True, null=True)
    address = models.TextField(blank=True, null=True)
    date_of_birth = models.DateField(blank=True, null=True)
    # Student specific
    student_class = models.CharField(max_length=100, blank=True, null=True)
    student_subject = models.CharField(max_length=100, blank=True, null=True)
    # Tutor specific
    qualification = models.CharField(max_length=255, blank=True, null=True)
    tutor_classes = models.JSONField(blank=True, null=True, default=list)
    tutor_subjects = models.JSONField(blank=True, null=True, default=list)
    # Parent specific
    parent_student_name = models.CharField(max_length=150, blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    def get_full_name(self):
        """Return the first_name plus the last_name, with a space in between."""
        full_name = f"{self.first_name} {self.last_name}".strip()
        return full_name if full_name else self.username

    def __str__(self):
        return f"{self.username} ({self.get_role_display()})"

class Class(models.Model):
    name = models.CharField(max_length=100)
    description = models.TextField(blank=True)
    # Keep old subject field for backward compatibility
    subject = models.CharField(max_length=100, blank=True)
    # New many-to-many relationship for multiple subjects
    subjects = models.ManyToManyField(Subject, related_name='classes', blank=True)
    class_name = models.CharField(max_length=100, blank=True)
    date = models.DateField(blank=True, null=True)
    tutor = models.ForeignKey(User, on_delete=models.CASCADE, related_name='taught_classes')
    start_time = models.TimeField(blank=True, null=True)
    end_time = models.TimeField(blank=True, null=True)
    day_of_week = models.CharField(max_length=10, blank=True)
    students = models.ManyToManyField(User, related_name='enrolled_classes', blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def get_subjects_display(self):
        """Return a string representation of all subjects"""
        if self.subjects.exists():
            subject_names = []
            for subject in self.subjects.all():
                # Extract just the subject name, removing class prefixes like "Class 10 Physics" -> "Physics"
                subject_name = subject.name
                if ' ' in subject_name:
                    # Split by space and take the last part (the actual subject name)
                    parts = subject_name.split()
                    if len(parts) > 1 and parts[0].lower() in ['class', 'grade', 'std']:
                        subject_name = ' '.join(parts[1:])
                subject_names.append(subject_name)
            return ', '.join(subject_names)
        
        if self.subject:
            # Extract just the subject name, removing class prefixes
            subject_name = self.subject
            if ' ' in subject_name:
                parts = subject_name.split()
                if len(parts) > 1 and parts[0].lower() in ['class', 'grade', 'std']:
                    subject_name = ' '.join(parts[1:])
            return subject_name
        
        return 'Not specified'

    def __str__(self):
        return f"{self.name} ({self.tutor.username})"

class Attendance(models.Model):
    student = models.ForeignKey(User, on_delete=models.CASCADE, related_name='attendances')
    class_session = models.ForeignKey(Class, on_delete=models.CASCADE, related_name='attendances')
    date = models.DateField()
    is_present = models.BooleanField(default=False)
    marked_by = models.ForeignKey(User, on_delete=models.CASCADE, related_name='marked_attendances')
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.student.username} - {self.class_session.name} - {self.date}"

class Doubt(models.Model):
    student = models.ForeignKey(User, on_delete=models.CASCADE, related_name='doubts')
    # Optional basic subject table for normalization
    # Keep backward compatibility by allowing null/blank
    # Subject and class group can be left as simple text too via below fields
    question = models.TextField()
    answer = models.TextField(blank=True)
    subject_text = models.CharField(max_length=100, blank=True)
    class_group_text = models.CharField(max_length=100, blank=True)
    class_group = models.ForeignKey('Class', on_delete=models.SET_NULL, null=True, blank=True, related_name='doubts')
    related_materials = models.ManyToManyField('StudyMaterial', blank=True, related_name='related_doubts')
    is_resolved = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    def __str__(self):
        return f"{self.student.username} - {self.subject_text or 'subject'}"

class StudyMaterial(models.Model):
    tutor = models.ForeignKey(User, on_delete=models.CASCADE, related_name='study_materials')
    title = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    file = models.FileField(upload_to='materials/', blank=True, null=True)
    subject = models.CharField(max_length=100)
    class_name = models.CharField(max_length=100)
    ai_summary = models.TextField(blank=True, null=True)
    summary_generated_at = models.DateTimeField(blank=True, null=True)
    uploaded_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.title} ({self.tutor.username})"

class LeaveRequest(models.Model):
    LEAVE_TYPE_CHOICES = [
        ('full_day', 'Full Day Leave'),
        ('subject_hour', 'Subject Hour Leave'),
    ]
    
    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('approved', 'Approved'),
        ('rejected', 'Rejected'),
    ]
    
    student = models.ForeignKey(User, on_delete=models.CASCADE, related_name='leave_requests')
    leave_type = models.CharField(max_length=15, choices=LEAVE_TYPE_CHOICES, default='full_day')
    class_session = models.ForeignKey(Class, on_delete=models.SET_NULL, null=True, blank=True, related_name='leave_requests')
    start_date = models.DateField()
    end_date = models.DateField(blank=True, null=True)  # Optional for subject hour leaves
    reason = models.TextField()
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default='pending')
    approved_by = models.ForeignKey(User, on_delete=models.CASCADE, related_name='approved_leave_requests', blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    def __str__(self):
        if self.class_session:
            return f"{self.student.username} - {self.class_session.name} - {self.get_leave_type_display()} - {self.status}"
        else:
            return f"{self.student.username} - {self.get_leave_type_display()} - {self.status}"

# StudentEnrollment model (moved to avoid duplication)

class Notification(models.Model):
    NOTIFICATION_TYPES = [
        ('attendance_absent', 'Student Absent'),
        ('attendance_present', 'Student Present'),
        ('leave_approved', 'Leave Request Approved'),
        ('leave_rejected', 'Leave Request Rejected'),
        ('general', 'General Notification'),
    ]
    
    recipient = models.ForeignKey(User, on_delete=models.CASCADE, related_name='notifications')
    sender = models.ForeignKey(User, on_delete=models.CASCADE, related_name='sent_notifications', null=True, blank=True)
    notification_type = models.CharField(max_length=20, choices=NOTIFICATION_TYPES)
    title = models.CharField(max_length=200)
    message = models.TextField()
    is_read = models.BooleanField(default=False)
    related_student = models.ForeignKey(User, on_delete=models.CASCADE, related_name='related_notifications', null=True, blank=True)
    related_class = models.ForeignKey(Class, on_delete=models.CASCADE, null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        ordering = ['-created_at']
    
    def __str__(self):
        return f"{self.title} - {self.recipient.username}"

class StudentEnrollment(models.Model):
    student = models.ForeignKey(User, on_delete=models.CASCADE, related_name='enrollments')
    subject = models.ForeignKey(Subject, on_delete=models.CASCADE, related_name='enrollments')
    class_name = models.CharField(max_length=100, blank=True, null=True)
    enrolled_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        unique_together = ['student', 'subject']
        ordering = ['-enrolled_at']
    
    def __str__(self):
        return f"{self.student.username} - {self.subject.name}"
