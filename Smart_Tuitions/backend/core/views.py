from rest_framework import status
from rest_framework.decorators import api_view, permission_classes, authentication_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from django.contrib.auth import login, logout, authenticate
from django.views.decorators.csrf import csrf_exempt
from django.http import FileResponse, Http404
from django.db import models
from .serializers import UserRegistrationSerializer, UserSerializer, StudyMaterialSerializer, ClassSerializer, DoubtSerializer, LeaveRequestSerializer, SubjectSerializer, StudentEnrollmentSerializer, AttendanceSerializer, NotificationSerializer
from .models import User, StudyMaterial, Class, Doubt, Subject, StudentEnrollment, LeaveRequest, Attendance, Notification
import logging
import os
import requests
from datetime import date, datetime

logger = logging.getLogger(__name__)

# Custom authentication middleware
def get_user_from_headers(request):
    """Get user from custom headers or session"""
    # First try to get user from session
    if request.user.is_authenticated:
        return request.user
    
    # Then try to get user from custom headers
    user_id = request.headers.get('X-User-ID')
    if user_id:
        try:
            user = User.objects.get(id=int(user_id))
            # Set the user on the request for this request
            request.user = user
            return user
        except (User.DoesNotExist, ValueError):
            pass
    
    return None

@api_view(['GET'])
@permission_classes([AllowAny])
def api_root(request):
    return Response({
        'service': 'Smart Tuitions API',
        'status': 'ok'
    }, status=status.HTTP_200_OK)

@api_view(['GET'])
@permission_classes([AllowAny])
def get_csrf_token(request):
    """Get CSRF token for frontend"""
    from django.middleware.csrf import get_token
    csrf_token = get_token(request)
    return Response({'csrfToken': csrf_token})

# Authentication endpoints
@api_view(['POST'])
@permission_classes([AllowAny])
@csrf_exempt
def register(request):
    logger.info(f"Registration request received: {request.data}")
    serializer = UserRegistrationSerializer(data=request.data)
    if serializer.is_valid():
        logger.info("Serializer is valid, creating user...")
        user = serializer.save()
        logger.info(f"User created successfully: {user.username}")
        return Response(UserSerializer(user).data, status=status.HTTP_201_CREATED)
    else:
        logger.error(f"Serializer validation failed: {serializer.errors}")
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

@api_view(['POST'])
@permission_classes([AllowAny])
@csrf_exempt
def login_view(request):
    try:
        username = request.data.get('username')
        password = request.data.get('password')
        
        if not username or not password:
            return Response({'error': 'Username and password are required'}, status=status.HTTP_400_BAD_REQUEST)
        
        user = authenticate(request, username=username, password=password)
        if user:
            login(request, user)
            user_data = UserSerializer(user).data
            return Response({'user': user_data, 'message': 'Login successful'})
        else:
            return Response({'error': 'Invalid credentials'}, status=status.HTTP_401_UNAUTHORIZED)
    except Exception as e:
        logger.error(f"Login error: {str(e)}")
        return Response({'error': 'Login failed. Please try again.'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['POST'])
@permission_classes([AllowAny])
@csrf_exempt
def logout_view(request):
    logout(request)
    return Response({'message': 'Logged out successfully'})

@api_view(['GET'])
@permission_classes([AllowAny])
def user_profile(request):
    user = get_user_from_headers(request)
    if not user:
        return Response({'error': 'Authentication required'}, status=status.HTTP_401_UNAUTHORIZED)
    return Response(UserSerializer(user).data)

@api_view(['GET'])
@permission_classes([AllowAny])
def check_auth(request):
    user = get_user_from_headers(request)
    if user:
        return Response({'authenticated': True, 'user': UserSerializer(user).data})
    return Response({'authenticated': False})

# Tutor endpoints
@api_view(['GET'])
@permission_classes([AllowAny])
@csrf_exempt
def tutor_materials(request):
    """Get study materials for tutor"""
    user = get_user_from_headers(request)
    if not user:
        return Response({'error': 'Authentication required'}, status=status.HTTP_401_UNAUTHORIZED)
    
    if user.role != 'tutor':
        return Response({'error': 'Access denied. Tutor role required.'}, status=status.HTTP_403_FORBIDDEN)
    
    try:
        materials = StudyMaterial.objects.filter(tutor=user).order_by('-uploaded_at')
        serializer = StudyMaterialSerializer(materials, many=True)
        # Ensure we always return an array
        materials_data = serializer.data if isinstance(serializer.data, list) else []
        return Response({
            'materials': materials_data,
            'count': len(materials_data)
        })
    except Exception as e:
        logger.error(f"Error getting tutor materials: {str(e)}")
        return Response({'error': 'Failed to get materials'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['GET'])
@permission_classes([AllowAny])
def teacher_dashboard(request):
    """Get teacher dashboard data"""
    user = get_user_from_headers(request)
    if not user:
        return Response({'error': 'Authentication required'}, status=status.HTTP_401_UNAUTHORIZED)
    
    if user.role != 'tutor':
        return Response({'error': 'Access denied. Tutor role required.'}, status=status.HTTP_403_FORBIDDEN)
    
    try:
        # Get tutor's classes
        classes = Class.objects.filter(tutor=user).order_by('-created_at')
        classes_serializer = ClassSerializer(classes, many=True)
        
        # Get tutor's study materials
        materials = StudyMaterial.objects.filter(created_by=user).order_by('-created_at')
        materials_serializer = StudyMaterialSerializer(materials, many=True)
        
        # Get leave requests for tutor's classes
        leave_requests = LeaveRequest.objects.filter(
            class_session__tutor=user
        ).order_by('-created_at')
        leave_serializer = LeaveRequestSerializer(leave_requests, many=True)
        
        # Ensure we always return arrays
        classes_data = classes_serializer.data if isinstance(classes_serializer.data, list) else []
        materials_data = materials_serializer.data if isinstance(materials_serializer.data, list) else []
        leave_requests_data = leave_serializer.data if isinstance(leave_serializer.data, list) else []
        
        return Response({
            'classes': classes_data,
            'materials': materials_data,
            'leave_requests': leave_requests_data
        })
        
    except Exception as e:
        logger.error(f"Error getting teacher dashboard: {str(e)}")
        return Response({'error': 'Failed to get dashboard data'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['GET', 'POST'])
@permission_classes([AllowAny])
@csrf_exempt
def tutor_classes(request):
    """Get or create tutor classes"""
    user = get_user_from_headers(request)
    if not user:
        return Response({'error': 'Authentication required'}, status=status.HTTP_401_UNAUTHORIZED)
    
    if user.role != 'tutor':
        return Response({'error': 'Access denied. Tutor role required.'}, status=status.HTTP_403_FORBIDDEN)
    
    if request.method == 'GET':
        classes = Class.objects.filter(tutor=user).order_by('-created_at')
        serializer = ClassSerializer(classes, many=True)
        return Response({'classes': serializer.data})
    
    elif request.method == 'POST':
        serializer = ClassSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save(tutor=user)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

@api_view(['GET', 'PUT', 'DELETE'])
@permission_classes([AllowAny])
@csrf_exempt
def tutor_class_detail(request, class_id):
    """Get, update, or delete a specific class"""
    user = get_user_from_headers(request)
    if not user:
        return Response({'error': 'Authentication required'}, status=status.HTTP_401_UNAUTHORIZED)
    
    if user.role != 'tutor':
        return Response({'error': 'Access denied. Tutor role required.'}, status=status.HTTP_403_FORBIDDEN)
    
    try:
        class_obj = Class.objects.get(id=class_id, tutor=user)
    except Class.DoesNotExist:
        return Response({'error': 'Class not found'}, status=status.HTTP_404_NOT_FOUND)
    
    if request.method == 'GET':
        serializer = ClassSerializer(class_obj)
        return Response(serializer.data)
    
    elif request.method == 'PUT':
        serializer = ClassSerializer(class_obj, data=request.data)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    
    elif request.method == 'DELETE':
        class_obj.delete()
        return Response({'message': 'Class deleted successfully'})

@api_view(['GET', 'POST'])
@permission_classes([AllowAny])
@csrf_exempt
def tutor_materials(request):
    """Get or create study materials for tutor"""
    user = get_user_from_headers(request)
    if not user:
        return Response({'error': 'Authentication required'}, status=status.HTTP_401_UNAUTHORIZED)
    
    if user.role != 'tutor':
        return Response({'error': 'Access denied. Tutor role required.'}, status=status.HTTP_403_FORBIDDEN)
    
    if request.method == 'GET':
        materials = StudyMaterial.objects.filter(tutor=user).order_by('-uploaded_at')
        serializer = StudyMaterialSerializer(materials, many=True)
        return Response({'materials': serializer.data})
    
    elif request.method == 'POST':
        serializer = StudyMaterialSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save(tutor=user)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    
# Upload study material endpoint for teachers
@api_view(['POST'])
@permission_classes([AllowAny])
@csrf_exempt
def upload_study_material(request):
    """Upload study material with file and AI summary"""
    user = get_user_from_headers(request)
    if not user:
        return Response({'error': 'Authentication required'}, status=status.HTTP_401_UNAUTHORIZED)
    
    if user.role != 'tutor':
        return Response({'error': 'Access denied. Tutor role required.'}, status=status.HTTP_403_FORBIDDEN)
    
    try:
        title = request.data.get('title', '')
        subject_name = request.data.get('subject', '')
        content = request.data.get('content', '')
        file = request.FILES.get('file')
        
        if not title or not subject_name:
            return Response({'error': 'Title and subject are required'}, status=status.HTTP_400_BAD_REQUEST)
        
        # Get or create subject
        try:
            subject = Subject.objects.get(name=subject_name)
        except Subject.DoesNotExist:
            subject = Subject.objects.create(name=subject_name)
        
        # Generate AI summary if content is provided
        ai_summary = ""
        if content:
            from .ai_service import ai_service
            ai_result = ai_service.summarize_text(text=content, max_length=300, min_length=100)
            ai_summary = ai_result['summary']
        
        # Create study material
        material = StudyMaterial.objects.create(
            title=title,
            subject=subject,
            content=content,
            ai_summary=ai_summary,
            created_by=user
        )
        
        # Handle file upload if provided
        if file:
            # Save file to media directory
            import os
            from django.conf import settings
            
            # Create materials directory if it doesn't exist
            materials_dir = os.path.join(settings.MEDIA_ROOT, 'materials')
            os.makedirs(materials_dir, exist_ok=True)
            
            # Save file
            file_path = os.path.join(materials_dir, file.name)
            with open(file_path, 'wb+') as destination:
                for chunk in file.chunks():
                    destination.write(chunk)
            
            # Update material with file path
            material.file_path = f'materials/{file.name}'
            material.save()
        
        serializer = StudyMaterialSerializer(material)
        return Response(serializer.data, status=status.HTTP_201_CREATED)
        
    except Exception as e:
        logger.error(f"Error uploading study material: {str(e)}")
        return Response({'error': 'Failed to upload study material'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

# Student materials endpoint - show materials for enrolled subjects only
@api_view(['GET'])
@permission_classes([AllowAny])
@csrf_exempt
def student_materials(request):
    """Get study materials for student's enrolled subjects"""
    user = get_user_from_headers(request)
    if not user:
        return Response({'error': 'Authentication required'}, status=status.HTTP_401_UNAUTHORIZED)
    
    if user.role != 'student':
        return Response({'error': 'Access denied. Student role required.'}, status=status.HTTP_403_FORBIDDEN)

    try:
        # Get student's enrolled subjects
        enrollments = StudentEnrollment.objects.filter(student=user)
        enrolled_subjects = [enrollment.subject for enrollment in enrollments]
        
        if not enrolled_subjects:
            return Response({'materials': []})
        
        # Get materials for enrolled subjects only
        materials = StudyMaterial.objects.filter(
            subject__in=enrolled_subjects
        ).order_by('-created_at')
        
        serializer = StudyMaterialSerializer(materials, many=True)
        # Ensure we always return an array
        materials_data = serializer.data if isinstance(serializer.data, list) else []
        return Response({
            'materials': materials_data,
            'count': len(materials_data)
        })
        
    except Exception as e:
        logger.error(f"Error getting student materials: {str(e)}")
        return Response({'error': 'Failed to get materials'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

# Placeholder functions for other endpoints
@api_view(['GET', 'PUT', 'DELETE'])
@permission_classes([AllowAny])
@csrf_exempt
def tutor_material_detail(request, material_id):
    """Get, update, or delete a specific study material"""
    user = get_user_from_headers(request)
    if not user:
        return Response({'error': 'Authentication required'}, status=status.HTTP_401_UNAUTHORIZED)
    
    if user.role != 'tutor':
        return Response({'error': 'Access denied. Tutor role required.'}, status=status.HTTP_403_FORBIDDEN)
    
    try:
        material = StudyMaterial.objects.get(id=material_id, tutor=user)
    except StudyMaterial.DoesNotExist:
        return Response({'error': 'Material not found'}, status=status.HTTP_404_NOT_FOUND)
    
    if request.method == 'GET':
        serializer = StudyMaterialSerializer(material)
        return Response(serializer.data)
    
    elif request.method == 'PUT':
        serializer = StudyMaterialSerializer(material, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    
    elif request.method == 'DELETE':
        material.delete()
        return Response({'message': 'Material deleted successfully'}, status=status.HTTP_200_OK)

@api_view(['POST'])
@permission_classes([AllowAny])
@csrf_exempt
def regenerate_material_summary(request, material_id):
    """Regenerate AI summary for a study material"""
    return Response({'message': 'Function not implemented yet'})

@api_view(['GET'])
@permission_classes([AllowAny])
@csrf_exempt
def tutor_leave_requests(request):
    """Get leave requests for tutor's classes"""
    return Response({'leave_requests': []})

@api_view(['POST'])
@permission_classes([AllowAny])
@csrf_exempt
def approve_leave_request(request, request_id):
    """Approve a leave request"""
    return Response({'message': 'Leave request approved'})

@api_view(['POST'])
@permission_classes([AllowAny])
@csrf_exempt
def reject_leave_request(request, request_id):
    """Reject a leave request"""
    return Response({'message': 'Leave request rejected'})

@api_view(['GET', 'POST'])
@permission_classes([AllowAny])
@csrf_exempt
def tutor_attendance(request):
    """Get or mark attendance"""
    return Response({'message': 'Function not implemented yet'})

@api_view(['GET'])
@permission_classes([AllowAny])
@csrf_exempt
def tutor_class_students(request, class_id):
    """Get students for a specific class"""
    return Response({'students': []})

@api_view(['GET'])
@permission_classes([AllowAny])
@csrf_exempt
def tutor_classes_for_attendance(request):
    """Get tutor's classes for attendance marking"""
    return Response({'classes': []})

@api_view(['GET'])
@permission_classes([AllowAny])
@csrf_exempt
def class_students_for_attendance(request, class_id):
    """Get students for attendance marking"""
    return Response({'students': []})

@api_view(['GET'])
@permission_classes([AllowAny])
@csrf_exempt
def class_available_dates(request, class_id):
    """Get available dates for a class"""
    return Response({'dates': []})

@api_view(['POST'])
@permission_classes([AllowAny])
@csrf_exempt
def mark_class_attendance(request):
    """Mark attendance for a class"""
    return Response({'message': 'Attendance marked'})

# Student endpoints
@api_view(['GET'])
@permission_classes([AllowAny])
@csrf_exempt
def student_schedules(request):
    """Get student's class schedules"""
    return Response({'schedules': []})

@api_view(['GET'])
@permission_classes([AllowAny])
@csrf_exempt
def download_material(request, material_id):
    """Download a study material file"""
    return Response({'message': 'Download not implemented yet'})

@api_view(['GET', 'POST'])
@permission_classes([AllowAny])
@csrf_exempt
def student_leave_request(request):
    """Get or submit leave requests"""
    return Response({'leave_requests': []})

@api_view(['POST'])
@permission_classes([AllowAny])
@csrf_exempt
def submit_leave_request(request):
    """Submit a new leave request"""
    return Response({'message': 'Leave request submitted'})

@api_view(['GET'])
@permission_classes([AllowAny])
@csrf_exempt
def student_enrolled_classes(request):
    """Get student's enrolled classes"""
    return Response({'classes': []})

@api_view(['GET', 'POST'])
@permission_classes([AllowAny])
@csrf_exempt
def student_doubts(request):
    """Get or submit student doubts"""
    return Response({'doubts': []})

@api_view(['POST'])
@permission_classes([AllowAny])
@csrf_exempt
def submit_doubt(request):
    """Submit a new doubt"""
    return Response({'message': 'Doubt submitted'})

@api_view(['GET', 'POST'])
@permission_classes([AllowAny])
@csrf_exempt
def resolve_doubt(request):
    """Resolve student doubts using AI"""
    return Response({'solution': 'AI solution not implemented yet'})

@api_view(['GET', 'POST'])
@permission_classes([AllowAny])
@csrf_exempt
def student_enrollments(request):
    """Get or create student enrollments"""
    return Response({'enrollments': []})

@api_view(['POST'])
@permission_classes([AllowAny])
@csrf_exempt
def create_enrollment(request):
    """Create a new enrollment"""
    return Response({'message': 'Enrollment created'})

@api_view(['GET', 'PUT', 'DELETE'])
@permission_classes([AllowAny])
@csrf_exempt
def student_enrollment_detail(request, enrollment_id):
    """Get, update, or delete a specific enrollment"""
    return Response({'enrollment': {}})

@api_view(['DELETE'])
@permission_classes([AllowAny])
@csrf_exempt
def delete_enrollment(request, enrollment_id):
    """Delete an enrollment"""
    return Response({'message': 'Enrollment deleted'})

# Notification endpoints
@api_view(['GET'])
@permission_classes([AllowAny])
@csrf_exempt
def notifications(request):
    """Get user notifications"""
    return Response({'notifications': []})

@api_view(['POST'])
@permission_classes([AllowAny])
@csrf_exempt
def mark_notification_read(request, notification_id):
    """Mark a notification as read"""
    return Response({'message': 'Notification marked as read'})

# Subject endpoints
@api_view(['GET'])
@permission_classes([AllowAny])
@csrf_exempt
def subjects_list(request):
    """Get list of all subjects"""
    try:
        subjects = Subject.objects.all()
        serializer = SubjectSerializer(subjects, many=True)
        # Ensure we always return an array
        subjects_data = serializer.data if isinstance(serializer.data, list) else []
        return Response({
            'subjects': subjects_data,
            'count': len(subjects_data)
        })
    except Exception as e:
        logger.error(f"Error getting subjects: {str(e)}")
        return Response({
            'subjects': [],
            'count': 0,
            'error': 'Failed to get subjects'
        })

@api_view(['POST'])
@permission_classes([AllowAny])
@csrf_exempt
def upload_study_material(request):
    """Upload study material with file and AI summary"""
    try:
        user = get_user_from_headers(request)
        if not user:
            return Response({'error': 'Authentication required'}, status=status.HTTP_401_UNAUTHORIZED)
        
        if user.role != 'tutor':
            return Response({'error': 'Access denied. Tutor role required.'}, status=status.HTTP_403_FORBIDDEN)
    except Exception as e:
        logger.error(f"Authentication error in upload_study_material: {str(e)}")
        return Response({'error': 'Authentication failed'}, status=status.HTTP_401_UNAUTHORIZED)

    try:
        logger.info(f"Upload request received. Data: {request.data}")
        logger.info(f"Files: {request.FILES}")
        
        title = request.data.get('title', '')
        subject_name = request.data.get('subject', '')
        content = request.data.get('content', '')
        file = request.FILES.get('file')

        logger.info(f"Parsed data - Title: {title}, Subject: {subject_name}, Content length: {len(content) if content else 0}, File: {file.name if file else 'None'}")

        if not title or not subject_name:
            return Response({'error': 'Title and subject are required'}, status=status.HTTP_400_BAD_REQUEST)

        # Get or create subject
        try:
            subject = Subject.objects.get(name=subject_name)
        except Subject.DoesNotExist:
            subject = Subject.objects.create(name=subject_name)

        # Generate AI summary if content is provided
        ai_summary = ""
        if content:
            from .ai_service import ai_service
            ai_result = ai_service.summarize_text(text=content, max_length=300, min_length=100)
            ai_summary = ai_result['summary']

        # Create study material first
        material = StudyMaterial.objects.create(
            title=title,
            subject=subject_name,
            class_name=request.data.get('class_name', ''),
            description=request.data.get('description', ''),
            ai_summary=ai_summary,
            tutor=user,
            file=file  # This will be None if no file provided, which might cause an error
        )

        serializer = StudyMaterialSerializer(material)
        return Response(serializer.data, status=status.HTTP_201_CREATED)

    except Exception as e:
        logger.error(f"Error uploading study material: {str(e)}")
        logger.error(f"Exception type: {type(e).__name__}")
        import traceback
        logger.error(f"Traceback: {traceback.format_exc()}")
        return Response({
            'error': 'Failed to upload study material',
            'details': str(e),
            'type': type(e).__name__
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['GET'])
@permission_classes([AllowAny])
@csrf_exempt
def download_material(request, material_id):
    """Download study material file"""
    user = get_user_from_headers(request)
    if not user:
        return Response({'error': 'Authentication required'}, status=status.HTTP_401_UNAUTHORIZED)
    
    if user.role != 'student':
        return Response({'error': 'Access denied. Student role required.'}, status=status.HTTP_403_FORBIDDEN)

    try:
        # Get the material
        material = StudyMaterial.objects.get(id=material_id)
        
        # Check if student is enrolled in the subject
        from .models import StudentEnrollment
        enrollment = StudentEnrollment.objects.filter(
            student=user,
            subject=material.subject
        ).exists()
        
        if not enrollment:
            return Response({'error': 'Access denied. You are not enrolled in this subject.'}, status=status.HTTP_403_FORBIDDEN)
        
        # Check if file exists
        if not material.file:
            return Response({'error': 'No file available for this material.'}, status=status.HTTP_404_NOT_FOUND)
        
        # Return file for download using Django's FileField
        from django.http import FileResponse
        return FileResponse(material.file, as_attachment=True, filename=material.file.name)
        
    except StudyMaterial.DoesNotExist:
        return Response({'error': 'Material not found.'}, status=status.HTTP_404_NOT_FOUND)
    except Exception as e:
        logger.error(f"Error downloading material: {str(e)}")
        return Response({'error': 'Failed to download material'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

# Test endpoint
@api_view(['GET'])
@permission_classes([AllowAny])
@csrf_exempt
def student_schedules(request):
    """Get class schedules for enrolled subjects only"""
    try:
        user = get_user_from_headers(request)
        if not user:
            return Response({'error': 'Authentication required'}, status=status.HTTP_401_UNAUTHORIZED)

        if user.role != 'student':
            return Response({'error': 'Access denied. Student role required.'}, status=status.HTTP_403_FORBIDDEN)

        # Get student's enrolled subjects
        enrollments = StudentEnrollment.objects.filter(student=user)
        enrolled_subjects = [enrollment.subject for enrollment in enrollments]
        
        if not enrolled_subjects:
            return Response({'schedules': []}, status=status.HTTP_200_OK)

        # Get classes only for enrolled subjects
        classes = Class.objects.filter(subject__in=enrolled_subjects)
        serializer = ClassSerializer(classes, many=True)
        
        return Response({'schedules': serializer.data}, status=status.HTTP_200_OK)

    except Exception as e:
        logger.error(f"Error fetching student schedules: {str(e)}")
        return Response({'error': 'Failed to fetch schedules'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['GET'])
@permission_classes([AllowAny])
@csrf_exempt
def student_materials(request):
    """Get study materials for enrolled subjects only"""
    try:
        user = get_user_from_headers(request)
        if not user:
            return Response({'error': 'Authentication required'}, status=status.HTTP_401_UNAUTHORIZED)

        if user.role != 'student':
            return Response({'error': 'Access denied. Student role required.'}, status=status.HTTP_403_FORBIDDEN)

        # Get student's enrolled subjects
        enrollments = StudentEnrollment.objects.filter(student=user)
        enrolled_subjects = [enrollment.subject for enrollment in enrollments]
        
        if not enrolled_subjects:
            return Response({'materials': []}, status=status.HTTP_200_OK)

        # Get materials only for enrolled subjects
        materials = StudyMaterial.objects.filter(subject__in=enrolled_subjects)
        serializer = StudyMaterialSerializer(materials, many=True)
        
        return Response({'materials': serializer.data}, status=status.HTTP_200_OK)

    except Exception as e:
        logger.error(f"Error fetching student materials: {str(e)}")
        return Response({'error': 'Failed to fetch materials'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

# Student Enrollment Functions
@api_view(['GET'])
@permission_classes([AllowAny])
@csrf_exempt
def student_enrollments(request):
    """Get student's enrollments"""
    try:
        user = get_user_from_headers(request)
        if not user:
            return Response({'error': 'Authentication required'}, status=status.HTTP_401_UNAUTHORIZED)

        if user.role != 'student':
            return Response({'error': 'Access denied. Student role required.'}, status=status.HTTP_403_FORBIDDEN)

        enrollments = StudentEnrollment.objects.filter(student=user)
        serializer = StudentEnrollmentSerializer(enrollments, many=True)
        
        return Response({'enrollments': serializer.data}, status=status.HTTP_200_OK)

    except Exception as e:
        logger.error(f"Error fetching student enrollments: {str(e)}")
        return Response({'error': 'Failed to fetch enrollments'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['POST'])
@permission_classes([AllowAny])
@csrf_exempt
def create_enrollment(request):
    """Create new enrollment for student"""
    try:
        user = get_user_from_headers(request)
        if not user:
            return Response({'error': 'Authentication required'}, status=status.HTTP_401_UNAUTHORIZED)

        if user.role != 'student':
            return Response({'error': 'Access denied. Student role required.'}, status=status.HTTP_403_FORBIDDEN)

        subject_name = request.data.get('subject')
        if not subject_name:
            return Response({'error': 'Subject is required'}, status=status.HTTP_400_BAD_REQUEST)

        # Get or create subject
        try:
            subject = Subject.objects.get(name=subject_name)
        except Subject.DoesNotExist:
            subject = Subject.objects.create(name=subject_name)

        # Check if already enrolled
        existing_enrollment = StudentEnrollment.objects.filter(
            student=user, 
            subject=subject
        ).exists()
        
        if existing_enrollment:
            return Response({'error': 'Already enrolled in this subject'}, status=status.HTTP_400_BAD_REQUEST)

        # Create enrollment
        enrollment = StudentEnrollment.objects.create(
            student=user,
            subject=subject
        )

        serializer = StudentEnrollmentSerializer(enrollment)
        return Response(serializer.data, status=status.HTTP_201_CREATED)

    except Exception as e:
        logger.error(f"Error creating enrollment: {str(e)}")
        return Response({'error': 'Failed to create enrollment'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['GET'])
@permission_classes([AllowAny])
@csrf_exempt
def student_enrollment_detail(request, enrollment_id):
    """Get specific enrollment details"""
    try:
        user = get_user_from_headers(request)
        if not user:
            return Response({'error': 'Authentication required'}, status=status.HTTP_401_UNAUTHORIZED)

        if user.role != 'student':
            return Response({'error': 'Access denied. Student role required.'}, status=status.HTTP_403_FORBIDDEN)

        enrollment = StudentEnrollment.objects.get(id=enrollment_id, student=user)
        serializer = StudentEnrollmentSerializer(enrollment)
        
        return Response(serializer.data, status=status.HTTP_200_OK)

    except StudentEnrollment.DoesNotExist:
        return Response({'error': 'Enrollment not found'}, status=status.HTTP_404_NOT_FOUND)
    except Exception as e:
        logger.error(f"Error fetching enrollment details: {str(e)}")
        return Response({'error': 'Failed to fetch enrollment details'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['DELETE'])
@permission_classes([AllowAny])
@csrf_exempt
def delete_enrollment(request, enrollment_id):
    """Delete enrollment"""
    try:
        user = get_user_from_headers(request)
        if not user:
            return Response({'error': 'Authentication required'}, status=status.HTTP_401_UNAUTHORIZED)

        if user.role != 'student':
            return Response({'error': 'Access denied. Student role required.'}, status=status.HTTP_403_FORBIDDEN)

        enrollment = StudentEnrollment.objects.get(id=enrollment_id, student=user)
        enrollment.delete()
        
        return Response({'message': 'Enrollment deleted successfully'}, status=status.HTTP_200_OK)

    except StudentEnrollment.DoesNotExist:
        return Response({'error': 'Enrollment not found'}, status=status.HTTP_404_NOT_FOUND)
    except Exception as e:
        logger.error(f"Error deleting enrollment: {str(e)}")
        return Response({'error': 'Failed to delete enrollment'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['GET', 'POST'])
@permission_classes([AllowAny])
@csrf_exempt
def tutor_classes(request):
    """Get all classes for a tutor or create a new class"""
    try:
        user = get_user_from_headers(request)
        if not user:
            return Response({'error': 'Authentication required'}, status=status.HTTP_401_UNAUTHORIZED)
        
        if user.role != 'tutor':
            return Response({'error': 'Access denied. Tutor role required.'}, status=status.HTTP_403_FORBIDDEN)
        
        if request.method == 'GET':
            # Get all classes for this tutor
            classes = Class.objects.filter(tutor=user).order_by('-created_at')
            class_data = []
            for cls in classes:
                class_data.append({
                    'id': cls.id,
                    'name': cls.name,
                    'class_name': cls.class_name,
                    'date': cls.date,
                    'start_time': cls.start_time,
                    'end_time': cls.end_time,
                    'day_of_week': cls.day_of_week,
                    'subject': cls.get_subjects_display(),
                    'tutor': cls.tutor.id,
                    'created_at': cls.created_at
                })
            
            return Response(class_data)
        
        elif request.method == 'POST':
            # Create a new class
            try:
                data = request.data.copy()
                logger.info(f"Creating class with data: {data}")
                
                # Validate required fields
                if not data.get('name'):
                    return Response({'error': 'Class name is required'}, status=status.HTTP_400_BAD_REQUEST)
                
                # Create the class
                class_obj = Class.objects.create(
                    name=data.get('name', ''),
                    class_name=data.get('class_name', ''),
                    date=data.get('date'),
                    start_time=data.get('start_time'),
                    end_time=data.get('end_time'),
                    day_of_week=data.get('day_of_week', ''),
                    subject=data.get('subject', ''),
                    tutor=user
                )
                
                # Handle subject_ids if provided (for many-to-many relationship)
                subject_ids = data.get('subject_ids', [])
                if subject_ids:
                    try:
                        # Get the Subject objects and add them to the class
                        subjects = Subject.objects.filter(id__in=subject_ids)
                        class_obj.subjects.set(subjects)
                        logger.info(f"Added {subjects.count()} subjects to class {class_obj.id}")
                    except Exception as subject_error:
                        logger.error(f"Error adding subjects to class: {str(subject_error)}")
                        # Don't fail the class creation if subject assignment fails
                
                logger.info(f"Class created successfully with ID: {class_obj.id}")
                
                return Response({
                    'id': class_obj.id,
                    'name': class_obj.name,
                    'class_name': class_obj.class_name,
                    'date': class_obj.date,
                    'start_time': class_obj.start_time,
                    'end_time': class_obj.end_time,
                    'day_of_week': class_obj.day_of_week,
                    'subject': class_obj.subject,
                    'tutor': class_obj.tutor.id,
                    'created_at': class_obj.created_at
                }, status=status.HTTP_201_CREATED)
                
            except Exception as create_error:
                logger.error(f"Error creating class: {str(create_error)}")
                return Response({'error': f'Failed to create class: {str(create_error)}'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
        
    except Exception as e:
        logger.error(f"Error in tutor_classes: {str(e)}")
        return Response({'error': 'Failed to process request'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['GET', 'PUT', 'DELETE'])
@permission_classes([AllowAny])
@csrf_exempt
def tutor_class_detail(request, class_id):
    """Get, update, or delete a specific class"""
    try:
        user = get_user_from_headers(request)
        if not user:
            return Response({'error': 'Authentication required'}, status=status.HTTP_401_UNAUTHORIZED)
        
        if user.role != 'tutor':
            return Response({'error': 'Access denied. Tutor role required.'}, status=status.HTTP_403_FORBIDDEN)
        
        try:
            class_obj = Class.objects.get(id=class_id, tutor=user)
        except Class.DoesNotExist:
            return Response({'error': 'Class not found'}, status=status.HTTP_404_NOT_FOUND)
        
        if request.method == 'GET':
            return Response({
                'id': class_obj.id,
                'name': class_obj.name,
                'class_name': class_obj.class_name,
                'date': class_obj.date,
                'start_time': class_obj.start_time,
                'end_time': class_obj.end_time,
                'day_of_week': class_obj.day_of_week,
                'subject': class_obj.subject,
                'tutor': class_obj.tutor.id,
                'created_at': class_obj.created_at
            })
        
        elif request.method == 'PUT':
            data = request.data
            class_obj.name = data.get('name', class_obj.name)
            class_obj.class_name = data.get('class_name', class_obj.class_name)
            class_obj.date = data.get('date', class_obj.date)
            class_obj.start_time = data.get('start_time', class_obj.start_time)
            class_obj.end_time = data.get('end_time', class_obj.end_time)
            class_obj.day_of_week = data.get('day_of_week', class_obj.day_of_week)
            class_obj.subject = data.get('subject', class_obj.subject)
            class_obj.save()
            
            return Response({
                'id': class_obj.id,
                'name': class_obj.name,
                'class_name': class_obj.class_name,
                'date': class_obj.date,
                'start_time': class_obj.start_time,
                'end_time': class_obj.end_time,
                'day_of_week': class_obj.day_of_week,
                'subject': class_obj.subject,
                'tutor': class_obj.tutor.id,
                'created_at': class_obj.created_at
            })
        
        elif request.method == 'DELETE':
            class_obj.delete()
            return Response({'message': 'Class deleted successfully'}, status=status.HTTP_200_OK)
        
    except Exception as e:
        logger.error(f"Error in tutor_class_detail: {str(e)}")
        return Response({'error': 'Failed to process request'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['GET'])
@permission_classes([AllowAny])
@csrf_exempt
def tutor_class_students(request, class_id):
    """Get students enrolled in a specific class"""
    try:
        user = get_user_from_headers(request)
        if not user:
            return Response({'error': 'Authentication required'}, status=status.HTTP_401_UNAUTHORIZED)
        
        if user.role != 'tutor':
            return Response({'error': 'Access denied. Tutor role required.'}, status=status.HTTP_403_FORBIDDEN)
        
        # Get the class
        try:
            class_obj = Class.objects.get(id=class_id, tutor=user)
        except Class.DoesNotExist:
            return Response({'error': 'Class not found'}, status=status.HTTP_404_NOT_FOUND)
        
        # Get students enrolled in the subjects that this class teaches
        # First get the subjects this class teaches
        class_subjects = []
        if class_obj.subjects.exists():
            class_subjects = list(class_obj.subjects.values_list('name', flat=True))
        elif class_obj.subject:
            class_subjects = [class_obj.subject]
        
        logger.info(f"Class {class_id} teaches subjects: {class_subjects}")
        
        # Get students enrolled in these subjects
        enrolled_students = StudentEnrollment.objects.filter(
            subject__name__in=class_subjects
        ).select_related('student').distinct()
        
        student_data = []
        for enrollment in enrolled_students:
            student = enrollment.student
            student_data.append({
                'id': student.id,
                'username': student.username,
                'full_name': student.get_full_name(),
                'email': student.email,
                'student_class': student.student_class,
                'enrolled_subject': enrollment.subject.name
            })
        
        logger.info(f"Found {len(student_data)} students enrolled in subjects: {class_subjects}")
        
        # Return both students and class information
        return Response({
            'students': student_data,
            'class': {
                'id': class_obj.id,
                'name': class_obj.name,
                'class_name': class_obj.class_name,
                'subject': class_obj.get_subjects_display(),
                'date': class_obj.date,
                'start_time': class_obj.start_time,
                'end_time': class_obj.end_time,
                'tutor': {
                    'id': class_obj.tutor.id,
                    'username': class_obj.tutor.username,
                    'first_name': class_obj.tutor.first_name,
                    'last_name': class_obj.tutor.last_name
                }
            }
        })
        
    except Exception as e:
        logger.error(f"Error getting class students: {str(e)}")
        return Response({'error': 'Failed to get class students'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['POST'])
@permission_classes([AllowAny])
@csrf_exempt
def mark_class_attendance(request):
    """Mark attendance for a class"""
    try:
        user = get_user_from_headers(request)
        if not user:
            return Response({'error': 'Authentication required'}, status=status.HTTP_401_UNAUTHORIZED)
        
        if user.role != 'tutor':
            return Response({'error': 'Access denied. Tutor role required.'}, status=status.HTTP_403_FORBIDDEN)
        
        student_id = request.data.get('student')
        class_session_id = request.data.get('class_session')
        date = request.data.get('date')
        is_present = request.data.get('is_present', False)
        
        if not all([student_id, class_session_id, date]):
            return Response({'error': 'Missing required fields'}, status=status.HTTP_400_BAD_REQUEST)
        
        # Get the class
        try:
            class_obj = Class.objects.get(id=class_session_id, tutor=user)
        except Class.DoesNotExist:
            return Response({'error': 'Class not found'}, status=status.HTTP_404_NOT_FOUND)
        
        # Get the student
        try:
            student = User.objects.get(id=student_id)
        except User.DoesNotExist:
            return Response({'error': 'Student not found'}, status=status.HTTP_404_NOT_FOUND)
        
        # Create or update attendance record
        attendance, created = Attendance.objects.get_or_create(
            student=student,
            class_session=class_obj,
            date=date,
            defaults={'is_present': is_present, 'marked_by': user}
        )
        
        if not created:
            attendance.is_present = is_present
            attendance.marked_by = user
            attendance.save()
        
        return Response({
            'message': 'Attendance marked successfully',
            'attendance': {
                'student': student.get_full_name(),
                'class': class_obj.name,
                'date': date,
                'is_present': is_present
            }
        })
        
    except Exception as e:
        logger.error(f"Error marking attendance: {str(e)}")
        return Response({'error': 'Failed to mark attendance'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['GET'])
@permission_classes([AllowAny])
@csrf_exempt
def student_schedules(request):
    """Get class schedules for enrolled students"""
    try:
        user = get_user_from_headers(request)
        if not user:
            return Response({'error': 'Authentication required'}, status=status.HTTP_401_UNAUTHORIZED)
        
        if user.role != 'student':
            return Response({'error': 'Access denied. Student role required.'}, status=status.HTTP_403_FORBIDDEN)
        
        # Get all subjects the student is enrolled in
        enrolled_subjects = StudentEnrollment.objects.filter(student=user).values_list('subject__name', flat=True)
        
        # Get all classes that match the student's enrolled subjects
        classes = Class.objects.filter(
            subjects__name__in=enrolled_subjects
        ).distinct().order_by('date', 'start_time')
        
        class_data = []
        for cls in classes:
            class_data.append({
                'id': cls.id,
                'name': cls.name,
                'subject': cls.get_subjects_display(),
                'class_name': cls.class_name,
                'date': cls.date,
                'start_time': cls.start_time,
                'end_time': cls.end_time,
                'tutor': {
                    'id': cls.tutor.id,
                    'username': cls.tutor.username,
                    'first_name': cls.tutor.first_name,
                    'last_name': cls.tutor.last_name
                },
                'created_at': cls.created_at
            })
        
        return Response(class_data, status=status.HTTP_200_OK)
        
    except Exception as e:
        logger.error(f"Error fetching student schedules: {str(e)}")
        return Response({'error': 'Failed to fetch schedules'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['GET'])
@permission_classes([AllowAny])
@csrf_exempt
def student_materials(request):
    """Get study materials for enrolled students"""
    try:
        user = get_user_from_headers(request)
        if not user:
            return Response({'error': 'Authentication required'}, status=status.HTTP_401_UNAUTHORIZED)
        
        if user.role != 'student':
            return Response({'error': 'Access denied. Student role required.'}, status=status.HTTP_403_FORBIDDEN)
        
        # Get all subjects the student is enrolled in
        enrolled_subjects = StudentEnrollment.objects.filter(student=user).values_list('subject__name', flat=True)
        
        # Get all study materials that match the student's enrolled subjects
        materials = StudyMaterial.objects.filter(
            subject__in=enrolled_subjects
        ).order_by('-uploaded_at')
        
        material_data = []
        for material in materials:
            material_data.append({
                'id': material.id,
                'title': material.title,
                'description': material.description,
                'subject': material.subject,
                'file': material.file.url if material.file else None,
                'file_name': material.file.name.split('/')[-1] if material.file else None,
                'ai_summary': material.ai_summary,
                'tutor': {
                    'id': material.tutor.id,
                    'username': material.tutor.username,
                    'first_name': material.tutor.first_name,
                    'last_name': material.tutor.last_name
                },
                'created_at': material.uploaded_at
            })
        
        return Response(material_data, status=status.HTTP_200_OK)
        
    except Exception as e:
        logger.error(f"Error fetching student materials: {str(e)}")
        return Response({'error': 'Failed to fetch materials'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['GET'])
@permission_classes([AllowAny])
@csrf_exempt
def download_material(request, material_id):
    """Download a study material file"""
    try:
        user = get_user_from_headers(request)
        if not user:
            return Response({'error': 'Authentication required'}, status=status.HTTP_401_UNAUTHORIZED)
        
        if user.role != 'student':
            return Response({'error': 'Access denied. Student role required.'}, status=status.HTTP_403_FORBIDDEN)
        
        # Get the material
        try:
            material = StudyMaterial.objects.get(id=material_id)
        except StudyMaterial.DoesNotExist:
            return Response({'error': 'Material not found'}, status=status.HTTP_404_NOT_FOUND)
        
        # Check if student is enrolled in the subject of this material
        enrolled_subjects = StudentEnrollment.objects.filter(student=user).values_list('subject__name', flat=True)
        if material.subject not in enrolled_subjects:
            return Response({'error': 'Access denied. You are not enrolled in this subject.'}, status=status.HTTP_403_FORBIDDEN)
        
        # Check if file exists
        if not material.file:
            return Response({'error': 'File not available'}, status=status.HTTP_404_NOT_FOUND)
        
        # Return file download response
        from django.http import FileResponse
        import os
        
        file_path = material.file.path
        if not os.path.exists(file_path):
            return Response({'error': 'File not found on server'}, status=status.HTTP_404_NOT_FOUND)
        
        # Get file extension and set appropriate content type
        file_extension = os.path.splitext(file_path)[1].lower()
        content_types = {
            '.pdf': 'application/pdf',
            '.doc': 'application/msword',
            '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            '.ppt': 'application/vnd.ms-powerpoint',
            '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
            '.txt': 'text/plain',
            '.jpg': 'image/jpeg',
            '.jpeg': 'image/jpeg',
            '.png': 'image/png',
        }
        
        content_type = content_types.get(file_extension, 'application/octet-stream')
        
        # Create file response
        response = FileResponse(
            open(file_path, 'rb'),
            content_type=content_type,
            as_attachment=True,
            filename=material.file.name.split('/')[-1]
        )
        
        return response
        
    except Exception as e:
        logger.error(f"Error downloading material: {str(e)}")
        return Response({'error': 'Failed to download material'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['POST'])
@permission_classes([AllowAny])
@csrf_exempt
def summarize_text(request):
    """Text summarization using Hugging Face API"""
    try:
        user = get_user_from_headers(request)
        if not user:
            return Response({'error': 'Authentication required'}, status=status.HTTP_401_UNAUTHORIZED)
        
        if user.role != 'student':
            return Response({'error': 'Access denied. Student role required.'}, status=status.HTTP_403_FORBIDDEN)
        
        text = request.data.get('text', '').strip()
        if not text:
            return Response({'error': 'Text is required'}, status=status.HTTP_400_BAD_REQUEST)
        
        if len(text) < 50:
            return Response({'error': 'Text must be at least 50 characters long'}, status=status.HTTP_400_BAD_REQUEST)
        
        if len(text) > 10000:
            return Response({'error': 'Text is too long. Maximum 10,000 characters allowed'}, status=status.HTTP_400_BAD_REQUEST)
        
        logger.info(f"Text Summarization - Student: {user.id}, Text length: {len(text)}")
        
        try:
            # Hugging Face API configuration
            HUGGING_FACE_API_URL = "https://api-inference.huggingface.co/models/facebook/bart-large-cnn"
            HUGGING_FACE_API_KEY = "hf_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"  # Replace with your actual API key
            
            headers = {
                "Authorization": f"Bearer {HUGGING_FACE_API_KEY}"
            }
            
            # Prepare payload for Hugging Face
            payload = {
                "inputs": text,
                "parameters": {
                    "max_length": 150,
                    "min_length": 30,
                    "do_sample": False
                }
            }
            
            # Call Hugging Face API
            logger.info("Calling Hugging Face API for summarization...")
            response = requests.post(HUGGING_FACE_API_URL, headers=headers, json=payload, timeout=30)
            
            if response.status_code == 200:
                result = response.json()
                
                if isinstance(result, list) and len(result) > 0:
                    summary = result[0].get('summary_text', '')
                elif isinstance(result, dict):
                    summary = result.get('summary_text', result.get('generated_text', ''))
                else:
                    summary = str(result)
                
                if not summary:
                    raise ValueError("Empty summary received from API")
                
                logger.info(f"Successfully generated summary of length: {len(summary)}")
                
                return Response({
                    'summary': summary,
                    'original_length': len(text),
                    'summary_length': len(summary),
                    'reduction_percentage': round((1 - len(summary) / len(text)) * 100, 2),
                    'model': 'facebook/bart-large-cnn',
                    'powered_by': 'Hugging Face'
                }, status=status.HTTP_200_OK)
            else:
                error_msg = f"Hugging Face API returned status {response.status_code}"
                logger.error(f"Hugging Face API error: {response.text}")
                
                # Fallback to simple summarization
                raise Exception(error_msg)
        
        except Exception as hf_error:
            logger.warning(f"Hugging Face API failed: {str(hf_error)}. Using fallback summarization.")
            
            # Fallback: Simple extractive summarization
            sentences = text.split('. ')
            if len(sentences) <= 3:
                summary = text
            else:
                # Take first sentence, middle sentence, and last sentence
                summary = f"{sentences[0]}. {sentences[len(sentences)//2]}. {sentences[-1]}"
            
            return Response({
                'summary': summary,
                'original_length': len(text),
                'summary_length': len(summary),
                'reduction_percentage': round((1 - len(summary) / len(text)) * 100, 2),
                'model': 'Fallback Extractive Summarization',
                'powered_by': 'Built-in Algorithm',
                'note': 'Hugging Face API unavailable. Using fallback summarization. Please configure Hugging Face API key for better results.'
            }, status=status.HTTP_200_OK)
        
    except Exception as e:
        logger.error(f"Error in text summarization: {str(e)}")
        return Response({'error': 'Failed to summarize text. Please try again.'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['POST'])
@permission_classes([AllowAny])
@csrf_exempt
def resolve_doubt_ai(request):
    """AI-powered doubt resolution using study materials"""
    try:
        user = get_user_from_headers(request)
        if not user:
            return Response({'error': 'Authentication required'}, status=status.HTTP_401_UNAUTHORIZED)
        
        if user.role != 'student':
            return Response({'error': 'Access denied. Student role required.'}, status=status.HTTP_403_FORBIDDEN)
        
        question = request.data.get('question', '').strip()
        if not question:
            return Response({'error': 'Question is required'}, status=status.HTTP_400_BAD_REQUEST)
        
        logger.info(f"AI Doubt Resolution - Student: {user.id}, Question: {question[:100]}")
        
        # Get all subjects the student is enrolled in
        enrolled_subjects = StudentEnrollment.objects.filter(student=user).values_list('subject__name', flat=True)
        
        # Get all study materials for enrolled subjects
        materials = StudyMaterial.objects.filter(
            subject__in=enrolled_subjects
        ).order_by('-uploaded_at')
        
        if not materials.exists():
            return Response({
                'answer': 'I couldn\'t find any study materials in your enrolled subjects to help answer this question. Please make sure you have study materials uploaded by your teachers.',
                'related_materials': [],
                'sources': []
            }, status=status.HTTP_200_OK)
        
        # Build context from study materials
        context_parts = []
        related_materials_list = []
        
        for material in materials[:10]:  # Limit to 10 most recent materials
            material_context = f"Subject: {material.subject}\n"
            material_context += f"Title: {material.title}\n"
            material_context += f"Description: {material.description}\n"
            
            if material.ai_summary:
                material_context += f"Content Summary: {material.ai_summary}\n"
            
            context_parts.append(material_context)
            related_materials_list.append({
                'id': material.id,
                'title': material.title,
                'subject': material.subject,
                'description': material.description
            })
        
        context = "\n---\n".join(context_parts)
        
        # Create AI prompt
        prompt = f"""You are an educational AI assistant helping a student. Based on the following study materials, answer the student's question.

Study Materials Available:
{context}

Student's Question: {question}

Please provide a clear, detailed, and helpful answer based on the study materials provided. If the study materials don't contain enough information to fully answer the question, acknowledge this and provide the best answer you can based on what's available.

Answer:"""
        
        # Simple AI response generation (you can integrate with OpenAI, Gemini, or other AI services here)
        # For now, we'll provide a helpful response based on the materials
        
        answer = f"""Based on the study materials available in your subjects ({', '.join(set(enrolled_subjects))}), I've analyzed your question: "{question}"

I found {len(materials)} study materials that might help answer your question. """
        
        # Check if question keywords match any material subject
        question_lower = question.lower()
        relevant_subjects = [
            subject for subject in enrolled_subjects 
            if subject.lower() in question_lower
        ]
        
        if relevant_subjects:
            answer += f"\n\nYour question appears to be related to: {', '.join(relevant_subjects)}. "
        
        answer += f"\n\nPlease review the related materials below for detailed information. If you need more specific help, consider asking your teacher or providing more context about your question."
        
        # Note: To integrate real AI, you would call OpenAI, Google Gemini, or another AI service here
        # Example with OpenAI (requires openai package and API key):
        # from openai import OpenAI
        # client = OpenAI(api_key=settings.OPENAI_API_KEY)
        # response = client.chat.completions.create(
        #     model="gpt-4",
        #     messages=[{"role": "user", "content": prompt}]
        # )
        # answer = response.choices[0].message.content
        
        return Response({
            'answer': answer,
            'related_materials': related_materials_list[:5],  # Return top 5 materials
            'sources': [f"{mat.subject}: {mat.title}" for mat in materials[:5]],
            'note': 'This is a basic AI response. For more accurate answers, AI integration with services like OpenAI or Google Gemini can be added.'
        }, status=status.HTTP_200_OK)
        
    except Exception as e:
        logger.error(f"Error resolving doubt with AI: {str(e)}")
        return Response({'error': 'Failed to get AI response. Please try again.'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['GET'])
@permission_classes([AllowAny])
@csrf_exempt
def student_leave_request(request):
    """Get leave requests for a student"""
    try:
        user = get_user_from_headers(request)
        if not user:
            return Response({'error': 'Authentication required'}, status=status.HTTP_401_UNAUTHORIZED)
        
        if user.role != 'student':
            return Response({'error': 'Access denied. Student role required.'}, status=status.HTTP_403_FORBIDDEN)
        
        # Get all leave requests for this student
        leave_requests = LeaveRequest.objects.filter(student=user).order_by('-created_at')
        
        leave_data = []
        for leave in leave_requests:
            leave_data.append({
                'id': leave.id,
                'leave_type': leave.leave_type,
                'date': leave.date,
                'end_date': leave.end_date,
                'reason': leave.reason,
                'status': leave.status,
                'class_session': leave.class_session.id if leave.class_session else None,
                'class_name': leave.class_session.name if leave.class_session else None,
                'created_at': leave.created_at,
                'updated_at': leave.updated_at
            })
        
        return Response(leave_data, status=status.HTTP_200_OK)
        
    except Exception as e:
        logger.error(f"Error fetching student leave requests: {str(e)}")
        return Response({'error': 'Failed to fetch leave requests'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['POST'])
@permission_classes([AllowAny])
@csrf_exempt
def submit_leave_request(request):
    """Submit a leave request by student"""
    try:
        user = get_user_from_headers(request)
        if not user:
            return Response({'error': 'Authentication required'}, status=status.HTTP_401_UNAUTHORIZED)
        
        if user.role != 'student':
            return Response({'error': 'Access denied. Student role required.'}, status=status.HTTP_403_FORBIDDEN)
        
        # Get form data
        leave_type = request.data.get('leave_type')
        start_date = request.data.get('start_date')
        end_date = request.data.get('end_date')
        reason = request.data.get('reason')
        class_session_id = request.data.get('class_session')
        
        logger.info(f"Leave request submission - User: {user.id}, Data: {request.data}")
        
        # Validation
        if not leave_type:
            return Response({'error': 'Leave type is required'}, status=status.HTTP_400_BAD_REQUEST)
        if not start_date:
            return Response({'error': 'Start date is required'}, status=status.HTTP_400_BAD_REQUEST)
        if not reason:
            return Response({'error': 'Reason is required'}, status=status.HTTP_400_BAD_REQUEST)
        
        if leave_type not in ['full_day', 'subject_hour']:
            return Response({'error': 'Invalid leave type. Must be full_day or subject_hour'}, status=status.HTTP_400_BAD_REQUEST)
        
        # For subject hour leave, class session is required
        class_session = None
        if leave_type == 'subject_hour':
            if not class_session_id:
                return Response({'error': 'Class session is required for subject hour leave'}, status=status.HTTP_400_BAD_REQUEST)
            
            try:
                class_session = Class.objects.get(id=class_session_id)
            except Class.DoesNotExist:
                return Response({'error': 'Class session not found'}, status=status.HTTP_404_NOT_FOUND)
        
        # Check for duplicate leave requests
        existing_leave = None
        if leave_type == 'subject_hour' and class_session:
            # For subject hour leave, check if student already has a leave request for the same class on the same date
            existing_leave = LeaveRequest.objects.filter(
                student=user,
                leave_type='subject_hour',
                class_session=class_session,
                start_date=start_date,
                status__in=['pending', 'approved']
            ).first()
        elif leave_type == 'full_day':
            # For full day leave, check if student already has a leave request for the same date
            existing_leave = LeaveRequest.objects.filter(
                student=user,
                leave_type='full_day',
                start_date=start_date,
                status__in=['pending', 'approved']
            ).first()
        
        if existing_leave:
            if leave_type == 'subject_hour':
                subject_name = class_session.get_subjects_display()
                return Response({
                    'error': f'You already have a pending or approved leave request for {subject_name} on {start_date}. Please check your existing requests.'
                }, status=status.HTTP_400_BAD_REQUEST)
            else:
                return Response({
                    'error': f'You already have a pending or approved full day leave request for {start_date}. Please check your existing requests.'
                }, status=status.HTTP_400_BAD_REQUEST)
        
        # Create leave request
        leave_request = LeaveRequest.objects.create(
            student=user,
            leave_type=leave_type,
            start_date=start_date,
            end_date=end_date,
            reason=reason,
            class_session=class_session,
            status='pending'
        )
        
        # Create notification for tutor
        if class_session and class_session.tutor:
            Notification.objects.create(
                recipient=class_session.tutor,
                title='New Leave Request',
                message=f'{user.get_full_name() or user.username} has submitted a leave request for {start_date}.',
                notification_type='general'
            )
        
        return Response({
            'message': 'Leave request submitted successfully',
            'leave_request': {
                'id': leave_request.id,
                'leave_type': leave_request.leave_type,
                'start_date': leave_request.start_date,
                'end_date': leave_request.end_date,
                'reason': leave_request.reason,
                'status': leave_request.status,
                'class_session': leave_request.class_session.id if leave_request.class_session else None,
                'created_at': leave_request.created_at
            }
        }, status=status.HTTP_201_CREATED)
        
    except Exception as e:
        logger.error(f"Error submitting leave request: {str(e)}")
        return Response({'error': 'Failed to submit leave request'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['GET'])
@permission_classes([AllowAny])
@csrf_exempt
def student_enrolled_classes(request):
    """Get enrolled classes for a student"""
    try:
        user = get_user_from_headers(request)
        if not user:
            return Response({'error': 'Authentication required'}, status=status.HTTP_401_UNAUTHORIZED)
        
        if user.role != 'student':
            return Response({'error': 'Access denied. Student role required.'}, status=status.HTTP_403_FORBIDDEN)
        
        # Get all subjects the student is enrolled in
        enrolled_subjects = StudentEnrollment.objects.filter(student=user).values_list('subject__name', flat=True)
        
        # Get all classes that match the student's enrolled subjects
        classes = Class.objects.filter(
            subjects__name__in=enrolled_subjects
        ).distinct().order_by('date', 'start_time')
        
        class_data = []
        for cls in classes:
            class_data.append({
                'id': cls.id,
                'name': cls.name,
                'subject': cls.get_subjects_display(),
                'class_name': cls.class_name,
                'date': cls.date,
                'start_time': cls.start_time,
                'end_time': cls.end_time,
                'tutor': {
                    'id': cls.tutor.id,
                    'username': cls.tutor.username,
                    'first_name': cls.tutor.first_name,
                    'last_name': cls.tutor.last_name
                },
                'created_at': cls.created_at
            })
        
        return Response(class_data, status=status.HTTP_200_OK)
        
    except Exception as e:
        logger.error(f"Error fetching student enrolled classes: {str(e)}")
        return Response({'error': 'Failed to fetch enrolled classes'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['GET'])
@permission_classes([AllowAny])
@csrf_exempt
def tutor_leave_requests(request):
    """Get all leave requests for a tutor's classes"""
    try:
        user = get_user_from_headers(request)
        if not user:
            return Response({'error': 'Authentication required'}, status=status.HTTP_401_UNAUTHORIZED)
        
        if user.role != 'tutor':
            return Response({'error': 'Access denied. Tutor role required.'}, status=status.HTTP_403_FORBIDDEN)
        
        # Get all leave requests for students in tutor's classes
        leave_requests = LeaveRequest.objects.filter(
            class_session__tutor=user
        ).select_related('student', 'class_session').order_by('-created_at')
        
        leave_data = []
        for leave in leave_requests:
            leave_data.append({
                'id': leave.id,
                'student_id': leave.student.id,
                'student_name': leave.student.get_full_name() or leave.student.username,
                'leave_type': leave.leave_type,
                'leave_type_display': leave.get_leave_type_display(),
                'start_date': leave.start_date,
                'end_date': leave.end_date,
                'reason': leave.reason,
                'status': leave.status,
                'class_session': leave.class_session.id if leave.class_session else None,
                'class_name': leave.class_session.name if leave.class_session else None,
                'created_at': leave.created_at,
                'updated_at': leave.updated_at
            })
        
        return Response(leave_data, status=status.HTTP_200_OK)
        
    except Exception as e:
        logger.error(f"Error fetching tutor leave requests: {str(e)}")
        return Response({'error': 'Failed to fetch leave requests'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['POST'])
@permission_classes([AllowAny])
@csrf_exempt
def approve_leave_request(request, request_id):
    """Approve a leave request"""
    try:
        user = get_user_from_headers(request)
        if not user:
            return Response({'error': 'Authentication required'}, status=status.HTTP_401_UNAUTHORIZED)
        
        if user.role != 'tutor':
            return Response({'error': 'Access denied. Tutor role required.'}, status=status.HTTP_403_FORBIDDEN)
        
        # Get the leave request
        logger.info(f"Trying to approve leave request {request_id} for tutor {user.id}")
        
        # First try to get the leave request
        try:
            leave_request = LeaveRequest.objects.get(id=request_id)
            logger.info(f"Found leave request: {leave_request.id}, class_session: {leave_request.class_session}, tutor: {leave_request.class_session.tutor if leave_request.class_session else 'None'}")
        except LeaveRequest.DoesNotExist:
            logger.error(f"Leave request {request_id} not found")
            return Response({'error': 'Leave request not found'}, status=status.HTTP_404_NOT_FOUND)
        
        # Check if the leave request belongs to this tutor's classes
        # For full day leaves, we need to check if the student is enrolled in any of the tutor's classes
        if leave_request.class_session:
            # Subject hour leave - check if class belongs to tutor
            if leave_request.class_session.tutor != user:
                logger.error(f"Leave request {request_id} class does not belong to tutor {user.id}")
                return Response({'error': 'Leave request not found or access denied'}, status=status.HTTP_404_NOT_FOUND)
        else:
            # Full day leave - check if student is enrolled in any of tutor's classes
            student_enrollments = StudentEnrollment.objects.filter(student=leave_request.student)
            tutor_classes = Class.objects.filter(tutor=user)
            
            # Check if student is enrolled in any subject that the tutor teaches
            student_subjects = set(student_enrollments.values_list('subject__name', flat=True))
            tutor_subjects = set()
            for cls in tutor_classes:
                if cls.subjects.exists():
                    tutor_subjects.update(cls.subjects.values_list('name', flat=True))
                elif cls.subject:
                    tutor_subjects.add(cls.subject)
            
            if not student_subjects.intersection(tutor_subjects):
                logger.error(f"Leave request {request_id} student not enrolled in tutor {user.id} subjects")
                return Response({'error': 'Leave request not found or access denied'}, status=status.HTTP_404_NOT_FOUND)
        
        # Update status to approved
        leave_request.status = 'approved'
        leave_request.save()
        
        # Create notification for student
        Notification.objects.create(
            recipient=leave_request.student,
            title='Leave Request Approved',
            message=f'Your leave request for {leave_request.start_date} has been approved.',
            notification_type='leave_approved'
        )
        
        return Response({
            'message': 'Leave request approved successfully',
            'leave_request': {
                'id': leave_request.id,
                'status': leave_request.status
            }
        }, status=status.HTTP_200_OK)
        
    except LeaveRequest.DoesNotExist:
        return Response({'error': 'Leave request not found'}, status=status.HTTP_404_NOT_FOUND)
    except Exception as e:
        logger.error(f"Error approving leave request: {str(e)}")
        return Response({'error': 'Failed to approve leave request'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['POST'])
@permission_classes([AllowAny])
@csrf_exempt
def reject_leave_request(request, request_id):
    """Reject a leave request"""
    try:
        user = get_user_from_headers(request)
        if not user:
            return Response({'error': 'Authentication required'}, status=status.HTTP_401_UNAUTHORIZED)
        
        if user.role != 'tutor':
            return Response({'error': 'Access denied. Tutor role required.'}, status=status.HTTP_403_FORBIDDEN)
        
        # Get the leave request
        logger.info(f"Trying to reject leave request {request_id} for tutor {user.id}")
        
        # First try to get the leave request
        try:
            leave_request = LeaveRequest.objects.get(id=request_id)
            logger.info(f"Found leave request: {leave_request.id}, class_session: {leave_request.class_session}, tutor: {leave_request.class_session.tutor if leave_request.class_session else 'None'}")
        except LeaveRequest.DoesNotExist:
            logger.error(f"Leave request {request_id} not found")
            return Response({'error': 'Leave request not found'}, status=status.HTTP_404_NOT_FOUND)
        
        # Check if the leave request belongs to this tutor's classes
        # For full day leaves, we need to check if the student is enrolled in any of the tutor's classes
        if leave_request.class_session:
            # Subject hour leave - check if class belongs to tutor
            if leave_request.class_session.tutor != user:
                logger.error(f"Leave request {request_id} class does not belong to tutor {user.id}")
                return Response({'error': 'Leave request not found or access denied'}, status=status.HTTP_404_NOT_FOUND)
        else:
            # Full day leave - check if student is enrolled in any of tutor's classes
            student_enrollments = StudentEnrollment.objects.filter(student=leave_request.student)
            tutor_classes = Class.objects.filter(tutor=user)
            
            # Check if student is enrolled in any subject that the tutor teaches
            student_subjects = set(student_enrollments.values_list('subject__name', flat=True))
            tutor_subjects = set()
            for cls in tutor_classes:
                if cls.subjects.exists():
                    tutor_subjects.update(cls.subjects.values_list('name', flat=True))
                elif cls.subject:
                    tutor_subjects.add(cls.subject)
            
            if not student_subjects.intersection(tutor_subjects):
                logger.error(f"Leave request {request_id} student not enrolled in tutor {user.id} subjects")
                return Response({'error': 'Leave request not found or access denied'}, status=status.HTTP_404_NOT_FOUND)
        
        # Update status to rejected
        leave_request.status = 'rejected'
        leave_request.save()
        
        # Create notification for student
        Notification.objects.create(
            recipient=leave_request.student,
            title='Leave Request Rejected',
            message=f'Your leave request for {leave_request.start_date} has been rejected.',
            notification_type='leave_rejected'
        )
        
        return Response({
            'message': 'Leave request rejected successfully',
            'leave_request': {
                'id': leave_request.id,
                'status': leave_request.status
            }
        }, status=status.HTTP_200_OK)
        
    except LeaveRequest.DoesNotExist:
        return Response({'error': 'Leave request not found'}, status=status.HTTP_404_NOT_FOUND)
    except Exception as e:
        logger.error(f"Error rejecting leave request: {str(e)}")
        return Response({'error': 'Failed to reject leave request'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['POST'])
@permission_classes([AllowAny])
@csrf_exempt
def test_upload(request):
    """Test file upload endpoint"""
    return Response({'message': 'File upload test successful'})