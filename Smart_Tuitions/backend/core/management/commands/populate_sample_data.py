from django.core.management.base import BaseCommand
from django.contrib.auth import get_user_model
from core.models import Subject, Class, StudyMaterial, StudentEnrollment
from datetime import datetime, time, date
import os

User = get_user_model()

class Command(BaseCommand):
    help = 'Populate the database with sample data for testing'

    def handle(self, *args, **options):
        self.stdout.write('Creating sample data...')
        
        # Create subjects
        subjects_data = [
            {'name': 'Mathematics', 'description': 'Advanced Mathematics for Class 10'},
            {'name': 'Physics', 'description': 'Physics for Class 10'},
            {'name': 'Chemistry', 'description': 'Chemistry for Class 10'},
            {'name': 'Biology', 'description': 'Biology for Class 10'},
            {'name': 'English', 'description': 'English Language and Literature'},
        ]
        
        subjects = {}
        for subject_data in subjects_data:
            subject, created = Subject.objects.get_or_create(
                name=subject_data['name'],
                defaults={'description': subject_data['description']}
            )
            subjects[subject_data['name']] = subject
            if created:
                self.stdout.write(f'Created subject: {subject.name}')
            else:
                self.stdout.write(f'Subject already exists: {subject.name}')
        
        # Create a sample student
        student, created = User.objects.get_or_create(
            username='student1',
            defaults={
                'email': 'student1@example.com',
                'first_name': 'John',
                'last_name': 'Doe',
                'role': 'student',
                'student_class': '10',
                'student_subject': 'Mathematics,Physics',
                'phone_number': '1234567890',
            }
        )
        if created:
            student.set_password('password123')
            student.save()
            self.stdout.write(f'Created student: {student.username}')
        
        # Create a sample tutor
        tutor, created = User.objects.get_or_create(
            username='tutor1',
            defaults={
                'email': 'tutor1@example.com',
                'first_name': 'Jane',
                'last_name': 'Smith',
                'role': 'tutor',
                'qualification': 'M.Sc Mathematics',
                'tutor_classes': ['10', '12'],
                'tutor_subjects': ['Mathematics', 'Physics'],
                'phone_number': '0987654321',
            }
        )
        if created:
            tutor.set_password('password123')
            tutor.save()
            self.stdout.write(f'Created tutor: {tutor.username}')
        
        # Create sample classes
        classes_data = [
            {
                'name': 'Mathematics Class 10',
                'description': 'Advanced Mathematics for Class 10 students',
                'class_name': '10',
                'day_of_week': 'monday',
                'start_time': time(9, 0),
                'end_time': time(10, 0),
                'subjects': ['Mathematics']
            },
            {
                'name': 'Physics Class 10',
                'description': 'Physics for Class 10 students',
                'class_name': '10',
                'day_of_week': 'tuesday',
                'start_time': time(10, 0),
                'end_time': time(11, 0),
                'subjects': ['Physics']
            },
            {
                'name': 'Mathematics Class 12',
                'description': 'Advanced Mathematics for Class 12 students',
                'class_name': '12',
                'day_of_week': 'wednesday',
                'start_time': time(11, 0),
                'end_time': time(12, 0),
                'subjects': ['Mathematics']
            },
        ]
        
        for class_data in classes_data:
            class_obj, created = Class.objects.get_or_create(
                name=class_data['name'],
                tutor=tutor,
                defaults={
                    'description': class_data['description'],
                    'class_name': class_data['class_name'],
                    'day_of_week': class_data['day_of_week'],
                    'start_time': class_data['start_time'],
                    'end_time': class_data['end_time'],
                }
            )
            if created:
                # Add subjects to the class
                for subject_name in class_data['subjects']:
                    if subject_name in subjects:
                        class_obj.subjects.add(subjects[subject_name])
                self.stdout.write(f'Created class: {class_obj.name}')
        
        # Create sample study materials
        materials_data = [
            {
                'title': 'Algebra Basics',
                'description': 'Introduction to algebraic concepts for Class 10',
                'subject': 'Mathematics',
                'class_name': '10',
                'file_path': 'materials/algebra_basics.pdf'
            },
            {
                'title': 'Trigonometry Formulas',
                'description': 'Essential trigonometry formulas and identities',
                'subject': 'Mathematics',
                'class_name': '10',
                'file_path': 'materials/trigonometry_formulas.pdf'
            },
            {
                'title': 'Physics Laws and Principles',
                'description': 'Fundamental laws of physics for Class 10',
                'subject': 'Physics',
                'class_name': '10',
                'file_path': 'materials/physics_laws.pdf'
            },
            {
                'title': 'Chemical Reactions',
                'description': 'Types of chemical reactions and examples',
                'subject': 'Chemistry',
                'class_name': '10',
                'file_path': 'materials/chemical_reactions.pdf'
            },
        ]
        
        for material_data in materials_data:
            # Create a dummy file for testing
            file_path = f"media/{material_data['file_path']}"
            os.makedirs(os.path.dirname(file_path), exist_ok=True)
            with open(file_path, 'w') as f:
                f.write(f"This is a sample {material_data['title']} file content.")
            
            material, created = StudyMaterial.objects.get_or_create(
                title=material_data['title'],
                tutor=tutor,
                defaults={
                    'description': material_data['description'],
                    'subject': material_data['subject'],
                    'class_name': material_data['class_name'],
                    'file': material_data['file_path']
                }
            )
            if created:
                self.stdout.write(f'Created material: {material.title}')
        
        # Enroll student in Mathematics and Physics
        math_subject = subjects['Mathematics']
        physics_subject = subjects['Physics']
        
        StudentEnrollment.objects.get_or_create(
            student=student,
            subject=math_subject
        )
        self.stdout.write(f'Enrolled {student.username} in {math_subject.name}')
        
        StudentEnrollment.objects.get_or_create(
            student=student,
            subject=physics_subject
        )
        self.stdout.write(f'Enrolled {student.username} in {physics_subject.name}')
        
        self.stdout.write(
            self.style.SUCCESS('Successfully populated sample data!')
        )
        self.stdout.write('Sample accounts created:')
        self.stdout.write('Student: username=student1, password=password123')
        self.stdout.write('Tutor: username=tutor1, password=password123')
