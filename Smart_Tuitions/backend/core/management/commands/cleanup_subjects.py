from django.core.management.base import BaseCommand
from core.models import Subject

class Command(BaseCommand):
    help = 'Clean up invalid and duplicate subjects'

    def handle(self, *args, **options):
        # Remove subjects with invalid names (numbers, empty, etc.)
        invalid_subjects = Subject.objects.filter(
            name__regex=r'^\d+$|^$|^[^a-zA-Z]'
        )
        
        # Also remove subjects that are just numbers
        numeric_subjects = Subject.objects.filter(name__regex=r'^\d+$')
        invalid_subjects = invalid_subjects.union(numeric_subjects)
        
        count = invalid_subjects.count()
        if count > 0:
            self.stdout.write(f'Removing {count} invalid subjects...')
            invalid_subjects.delete()
        
        # Handle duplicate subjects (case insensitive)
        all_subjects = Subject.objects.all()
        seen_names = set()
        duplicates = []
        
        for subject in all_subjects:
            name_lower = subject.name.lower()
            if name_lower in seen_names:
                duplicates.append(subject)
            else:
                seen_names.add(name_lower)
        
        if duplicates:
            self.stdout.write(f'Removing {len(duplicates)} duplicate subjects...')
            for duplicate in duplicates:
                self.stdout.write(f'  - Removing duplicate: {duplicate.name}')
                duplicate.delete()
        
        # Create standard subjects if they don't exist
        standard_subjects = [
            'Mathematics', 'Physics', 'Chemistry', 'Biology', 
            'English', 'Computer Science'
        ]
        
        created_count = 0
        for subject_name in standard_subjects:
            subject, created = Subject.objects.get_or_create(name=subject_name)
            if created:
                created_count += 1
                self.stdout.write(f'  - Created subject: {subject_name}')
        
        self.stdout.write(
            self.style.SUCCESS(
                f'Cleanup complete. Removed {count} invalid subjects, '
                f'{len(duplicates)} duplicates, and created {created_count} standard subjects.'
            )
        )
