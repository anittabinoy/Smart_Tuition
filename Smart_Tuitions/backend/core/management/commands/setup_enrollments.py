from django.core.management.base import BaseCommand
from django.contrib.auth import get_user_model
from core.models import Class, Subject, StudentEnrollment

User = get_user_model()

class Command(BaseCommand):
    help = 'Setup student enrollments and class enrollments'

    def add_arguments(self, parser):
        parser.add_argument(
            '--auto-enroll',
            action='store_true',
            help='Automatically enroll students in classes based on their subject enrollments',
        )

    def handle(self, *args, **options):
        self.stdout.write(self.style.SUCCESS('Setting up enrollments...'))
        
        if options['auto_enroll']:
            self.auto_enroll_students()
        
        self.show_enrollment_summary()

    def auto_enroll_students(self):
        """Automatically enroll students in classes based on their subject enrollments"""
        students = User.objects.filter(role='student')
        classes = Class.objects.all()
        
        enrolled_count = 0
        
        for student in students:
            # Get subjects the student is enrolled in
            enrolled_subjects = StudentEnrollment.objects.filter(student=student).values_list('subject__name', flat=True)
            
            for class_obj in classes:
                # Check if class subjects match student's enrolled subjects
                class_subjects = class_obj.subjects.values_list('name', flat=True)
                
                # If student is enrolled in any subject taught in this class, enroll them
                if any(subject in enrolled_subjects for subject in class_subjects):
                    if not class_obj.students.filter(id=student.id).exists():
                        class_obj.students.add(student)
                        enrolled_count += 1
                        self.stdout.write(f'Enrolled {student.username} in {class_obj.name}')
        
        self.stdout.write(self.style.SUCCESS(f'Auto-enrolled {enrolled_count} students in classes'))

    def show_enrollment_summary(self):
        """Show summary of current enrollments"""
        self.stdout.write('\n' + '='*50)
        self.stdout.write('ENROLLMENT SUMMARY')
        self.stdout.write('='*50)
        
        # Subject enrollments
        subject_enrollments = StudentEnrollment.objects.count()
        self.stdout.write(f'Total Subject Enrollments: {subject_enrollments}')
        
        # Class enrollments
        total_class_enrollments = 0
        for class_obj in Class.objects.all():
            student_count = class_obj.students.count()
            total_class_enrollments += student_count
            if student_count > 0:
                self.stdout.write(f'  {class_obj.name}: {student_count} students')
        
        self.stdout.write(f'Total Class Enrollments: {total_class_enrollments}')
        
        # Students without enrollments
        students_without_subjects = User.objects.filter(role='student').exclude(
            id__in=StudentEnrollment.objects.values_list('student_id', flat=True)
        ).count()
        
        students_without_classes = User.objects.filter(role='student').exclude(
            id__in=Class.objects.values_list('students', flat=True)
        ).count()
        
        if students_without_subjects > 0:
            self.stdout.write(self.style.WARNING(f'Students without subject enrollments: {students_without_subjects}'))
        
        if students_without_classes > 0:
            self.stdout.write(self.style.WARNING(f'Students without class enrollments: {students_without_classes}'))
        
        self.stdout.write('='*50)
