from rest_framework import serializers
from django.contrib.auth import authenticate
from django.core.validators import RegexValidator
from .models import User, Class, Attendance, Doubt, LeaveRequest, StudyMaterial, Subject, StudentEnrollment, Notification

# Password validator - simplified to just require 8+ characters
password_validator = RegexValidator(
    regex=r'^.{8,}$',
    message='Password must be at least 8 characters long.'
)


class UserRegistrationSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, validators=[password_validator])
    password_confirm = serializers.CharField(write_only=True)
    full_name = serializers.CharField(write_only=True, required=True)

    # Student fields (API names as requested)
    class_you_study = serializers.CharField(required=False, allow_blank=True)
    subject_you_study = serializers.CharField(required=False, allow_blank=True)

    # Tutor fields (API names as requested, allow multiple)
    qualification = serializers.CharField(required=False, allow_blank=True)
    classes_you_teach = serializers.ListField(
        child=serializers.CharField(), required=False, allow_empty=True
    )
    subjects_you_teach = serializers.ListField(
        child=serializers.CharField(), required=False, allow_empty=True
    )

    # Parent fields (API names as requested)
    student_name = serializers.CharField(required=False, allow_blank=True)

    class Meta:
        model = User
        fields = (
            'username', 'email', 'password', 'password_confirm', 'role', 'phone_number',
            'address', 'date_of_birth', 'full_name',
            'class_you_study', 'subject_you_study',
            'qualification', 'classes_you_teach', 'subjects_you_teach',
            'student_name'
        )

    def validate(self, attrs):
        if attrs['password'] != attrs['password_confirm']:
            raise serializers.ValidationError("Passwords don't match")

        # Unique username ensured by model, but make a friendly message early
        if User.objects.filter(username=attrs['username']).exists():
            raise serializers.ValidationError({'username': 'Username already taken'})

        role = attrs.get('role', 'student')
        if role == 'student':
            required = ['class_you_study', 'subject_you_study', 'phone_number']
        elif role == 'tutor':
            required = ['qualification', 'phone_number']
        elif role == 'parent':
            required = ['phone_number', 'student_name']
        else:
            required = []

        missing = [f for f in required if not attrs.get(f)]
        if missing:
            raise serializers.ValidationError({f: 'This field is required for role' for f in missing})

        return attrs

    def create(self, validated_data):
        password = validated_data.pop('password')
        validated_data.pop('password_confirm', None)
        full_name = validated_data.pop('full_name', '')

        # Split full_name into first and last
        if not full_name or not full_name.strip():
            raise serializers.ValidationError({'full_name': 'Full name is required'})
            
        parts = full_name.strip().split()
        first_name = parts[0]
        last_name = ' '.join(parts[1:]) if len(parts) > 1 else ''

        user = User(
            username=validated_data.get('username'),
            email=validated_data.get('email'),
            role=validated_data.get('role', 'student'),
            phone_number=validated_data.get('phone_number'),
            address=validated_data.get('address'),
            date_of_birth=validated_data.get('date_of_birth'),
            first_name=first_name,
            last_name=last_name,
            student_class=validated_data.get('class_you_study'),
            student_subject=validated_data.get('subject_you_study'),
            qualification=validated_data.get('qualification'),
            tutor_classes=validated_data.get('classes_you_teach', []),
            tutor_subjects=validated_data.get('subjects_you_teach', []),
            parent_student_name=validated_data.get('student_name'),
        )
        user.set_password(password)
        user.save()
        return user

class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ('id', 'username', 'email', 'first_name', 'last_name', 'role', 'phone_number', 'address', 'date_of_birth', 'student_class', 'student_subject', 'qualification', 'tutor_classes', 'tutor_subjects', 'parent_student_name', 'created_at')
        read_only_fields = ('id', 'created_at')

class UserLoginSerializer(serializers.Serializer):
    username = serializers.CharField()
    password = serializers.CharField()
    
    def validate(self, attrs):
        username = attrs.get('username')
        password = attrs.get('password')
        
        if username and password:
            # Allow login by username or email
            user = authenticate(username=username, password=password)
            if not user:
                try:
                    possible = User.objects.filter(email=username).first()
                    if possible:
                        user = authenticate(username=possible.username, password=password)
                except Exception:
                    pass
            if not user:
                raise serializers.ValidationError('Invalid credentials')
            if not user.is_active:
                raise serializers.ValidationError('User account is disabled')
            attrs['user'] = user
        else:
            raise serializers.ValidationError('Must include username and password')
        
        return attrs

class SubjectSerializer(serializers.ModelSerializer):
    class Meta:
        model = Subject
        fields = ('id', 'name', 'description', 'created_at')
        read_only_fields = ('id', 'created_at')

class StudentEnrollmentSerializer(serializers.ModelSerializer):
    subject_name = serializers.CharField(source='subject.name', read_only=True)
    student_name = serializers.CharField(source='student.get_full_name', read_only=True)
    
    class Meta:
        model = StudentEnrollment
        fields = ('id', 'student', 'student_name', 'subject', 'subject_name', 'enrolled_at')
        read_only_fields = ('id', 'enrolled_at')

class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = (
            'id', 'username', 'email', 'role', 'phone_number', 'address', 'date_of_birth',
            'first_name', 'last_name', 'created_at',
            'student_class', 'student_subject',
            'qualification', 'tutor_classes', 'tutor_subjects',
            'parent_student_name'
        )
        read_only_fields = ('id', 'created_at')

class ClassSerializer(serializers.ModelSerializer):
    tutor_name = serializers.CharField(source='tutor.get_full_name', read_only=True)
    subjects_info = SubjectSerializer(source='subjects', many=True, read_only=True)
    subjects_display = serializers.CharField(source='get_subjects_display', read_only=True)
    subject_ids = serializers.ListField(
        child=serializers.IntegerField(), 
        write_only=True, 
        required=False,
        help_text="List of subject IDs to associate with this class"
    )
    
    class Meta:
        model = Class
        fields = (
            'id', 'name', 'description', 'subject', 'subjects', 'subjects_info', 
            'subjects_display', 'subject_ids', 'class_name', 'date', 'tutor', 
            'tutor_name', 'start_time', 'end_time', 'day_of_week', 'students', 'created_at'
        )
        read_only_fields = ('id', 'created_at', 'subjects_info', 'subjects_display')
    
    def create(self, validated_data):
        subject_ids = validated_data.pop('subject_ids', [])
        class_instance = super().create(validated_data)
        
        if subject_ids:
            # Create subjects if they don't exist and associate them
            subjects = []
            for subject_id in subject_ids:
                if isinstance(subject_id, int):
                    try:
                        subject = Subject.objects.get(id=subject_id)
                        subjects.append(subject)
                    except Subject.DoesNotExist:
                        pass
                elif isinstance(subject_id, str):
                    # If it's a string, create a new subject
                    subject, created = Subject.objects.get_or_create(name=subject_id)
                    subjects.append(subject)
            
            class_instance.subjects.set(subjects)
        
        return class_instance
    
    def update(self, instance, validated_data):
        subject_ids = validated_data.pop('subject_ids', None)
        class_instance = super().update(instance, validated_data)
        
        if subject_ids is not None:
            subjects = []
            for subject_id in subject_ids:
                if isinstance(subject_id, int):
                    try:
                        subject = Subject.objects.get(id=subject_id)
                        subjects.append(subject)
                    except Subject.DoesNotExist:
                        pass
                elif isinstance(subject_id, str):
                    subject, created = Subject.objects.get_or_create(name=subject_id)
                    subjects.append(subject)
            
            class_instance.subjects.set(subjects)
        
        return class_instance

class AttendanceSerializer(serializers.ModelSerializer):
    student_name = serializers.CharField(source='student.get_full_name', read_only=True)
    class_name = serializers.CharField(source='class_session.name', read_only=True)
    
    class Meta:
        model = Attendance
        fields = ('id', 'student', 'student_name', 'class_session', 'class_name', 'date', 'is_present', 'marked_by', 'created_at')
        read_only_fields = ('id', 'created_at')

class DoubtSerializer(serializers.ModelSerializer):
    student_name = serializers.CharField(source='student.get_full_name', read_only=True)
    # Will be defined after StudyMaterialSerializer class; use SerializerMethodField to avoid forward ref
    related_materials_info = serializers.SerializerMethodField()

    class Meta:
        model = Doubt
        fields = ('id', 'student', 'student_name', 'question', 'answer', 'subject_text', 'class_group_text', 'class_group', 'related_materials', 'related_materials_info', 'is_resolved', 'created_at', 'updated_at')
        read_only_fields = ('id', 'created_at', 'updated_at', 'related_materials_info')

    def get_related_materials_info(self, obj):
        return StudyMaterialSerializer(obj.related_materials.all(), many=True).data

class LeaveRequestSerializer(serializers.ModelSerializer):
    student_name = serializers.CharField(source='student.get_full_name', read_only=True)
    student_class = serializers.CharField(source='student.student_class', read_only=True)
    class_name = serializers.CharField(source='class_session.name', read_only=True)
    class_subjects = serializers.CharField(source='class_session.get_subjects_display', read_only=True)
    leave_type_display = serializers.CharField(source='get_leave_type_display', read_only=True)
    approved_by_name = serializers.CharField(source='approved_by.get_full_name', read_only=True)
    
    class Meta:
        model = LeaveRequest
        fields = ('id', 'student', 'student_name', 'student_class', 'leave_type', 'leave_type_display', 'class_session', 'class_name', 'class_subjects', 'start_date', 'end_date', 'reason', 'status', 'approved_by', 'approved_by_name', 'created_at', 'updated_at')
        read_only_fields = ('id', 'created_at', 'updated_at')
    
    def validate(self, data):
        leave_type = data.get('leave_type', 'full_day')
        class_session = data.get('class_session')
        end_date = data.get('end_date')
        
        # For subject hour leaves, class_session is required
        if leave_type == 'subject_hour' and not class_session:
            raise serializers.ValidationError({
                'class_session': 'Class session is required for subject hour leaves.'
            })
        
        # For full day leaves, end_date is required
        if leave_type == 'full_day' and not end_date:
            raise serializers.ValidationError({
                'end_date': 'End date is required for full day leaves.'
            })
        
        # For subject hour leaves, end_date is optional (defaults to start_date)
        if leave_type == 'subject_hour' and not end_date:
            data['end_date'] = data.get('start_date')
        
        return data

class StudyMaterialSerializer(serializers.ModelSerializer):
    tutor_name = serializers.CharField(source='tutor.get_full_name', read_only=True)

    class Meta:
        model = StudyMaterial
        fields = ('id', 'tutor', 'tutor_name', 'title', 'description', 'file', 'subject', 'class_name', 'ai_summary', 'summary_generated_at', 'uploaded_at')
        read_only_fields = ('id', 'uploaded_at', 'tutor_name', 'ai_summary', 'summary_generated_at')

class AttendanceSerializer(serializers.ModelSerializer):
    student_name = serializers.CharField(source='student.get_full_name', read_only=True)
    class_name = serializers.CharField(source='class_session.name', read_only=True)
    marked_by_name = serializers.CharField(source='marked_by.get_full_name', read_only=True)
    
    class Meta:
        model = Attendance
        fields = ('id', 'student', 'student_name', 'class_session', 'class_name', 'date', 'is_present', 'marked_by', 'marked_by_name', 'created_at')
        read_only_fields = ('id', 'created_at')

class NotificationSerializer(serializers.ModelSerializer):
    sender_name = serializers.CharField(source='sender.get_full_name', read_only=True)
    related_student_name = serializers.CharField(source='related_student.get_full_name', read_only=True)
    related_class_name = serializers.CharField(source='related_class.name', read_only=True)
    
    class Meta:
        model = Notification
        fields = ('id', 'recipient', 'sender', 'sender_name', 'notification_type', 'title', 'message', 'is_read', 'related_student', 'related_student_name', 'related_class', 'related_class_name', 'created_at')
        read_only_fields = ('id', 'created_at')

class StudyMaterialSerializer(serializers.ModelSerializer):
    class Meta:
        model = StudyMaterial
        fields = ('id', 'title', 'description', 'file', 'subject', 'class_name', 'ai_summary', 'summary_generated_at', 'uploaded_at', 'tutor')
        read_only_fields = ('id', 'uploaded_at', 'tutor')
