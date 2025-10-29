"""
AI Summarization Service using lightweight approach
"""
import logging
import re
from collections import Counter

logger = logging.getLogger(__name__)

class AISummarizationService:
    def __init__(self):
        self.summarizer = None
        self._initialize_model()
    
    def _initialize_model(self):
        """Initialize the summarization model"""
        try:
            # Try to use a lightweight summarization approach
            logger.info("Initializing AI summarization service")
            
            # For now, we'll use an intelligent text processing approach
            # This is more reliable than heavy ML models
            self.summarizer = "intelligent_processing"
            
            logger.info("AI summarization service initialized successfully")
            
        except Exception as e:
            logger.error(f"Failed to initialize AI service: {str(e)}")
            self.summarizer = None
    
    def summarize_text(self, text, max_length=150, min_length=50):
        """
        Generate intelligent summary of the input text
        
        Args:
            text (str): Input text to summarize
            max_length (int): Maximum length of summary
            min_length (int): Minimum length of summary
            
        Returns:
            dict: Summary result with text and metadata
        """
        try:
            if not self.summarizer:
                return self._fallback_summarization(text)
            
            # Clean and prepare text
            cleaned_text = self._clean_text(text)
            
            if len(cleaned_text.split()) < 50:
                return self._fallback_summarization(text)
            
            # Generate intelligent summary
            logger.info(f"Generating intelligent summary for text of length: {len(cleaned_text)}")
            
            summary_text = self._intelligent_summarization(cleaned_text, max_length, min_length)
            
            # Calculate compression ratio
            compression_ratio = round((1 - (len(summary_text) / len(cleaned_text))) * 100, 2)
            
            return {
                'summary': summary_text,
                'original_length': len(cleaned_text),
                'summary_length': len(summary_text),
                'compression_ratio': f"{compression_ratio}%",
                'ai_generated': True,
                'model_used': 'intelligent_text_processing'
            }
            
        except Exception as e:
            logger.error(f"Intelligent summarization failed: {str(e)}")
            return self._fallback_summarization(text)
    
    def _clean_text(self, text):
        """Clean and prepare text for summarization"""
        # Remove extra whitespace and normalize
        cleaned = ' '.join(text.split())
        
        # Remove very short sentences that might cause issues
        sentences = cleaned.split('.')
        filtered_sentences = [s.strip() for s in sentences if len(s.strip()) > 10]
        
        return '. '.join(filtered_sentences)
    
    def _intelligent_summarization(self, text, max_length, min_length):
        """Intelligent text summarization using NLP techniques"""
        try:
            # Split into sentences
            sentences = [s.strip() for s in text.split('.') if s.strip()]
            
            if len(sentences) <= 3:
                return text
            
            # Score sentences based on multiple factors
            sentence_scores = []
            
            for i, sentence in enumerate(sentences):
                score = 0
                
                # Position score (first and last sentences are important)
                if i == 0:
                    score += 3  # First sentence is very important
                elif i == len(sentences) - 1:
                    score += 2  # Last sentence is important
                elif i < 3:  # Early sentences are also important
                    score += 1
                
                # Length score (medium-length sentences are often key)
                word_count = len(sentence.split())
                if 15 <= word_count <= 40:  # Slightly longer sentences for better summaries
                    score += 1
                elif 10 <= word_count <= 50:  # Accept a wider range
                    score += 0.5
                
                # Keyword frequency score
                words = sentence.lower().split()
                word_freq = Counter(words)
                common_words = ['the', 'is', 'are', 'was', 'were', 'be', 'been', 'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could', 'should', 'may', 'might', 'can', 'must', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by']
                
                # Remove common words and count meaningful words
                meaningful_words = [w for w in words if w not in common_words and len(w) > 3]
                if meaningful_words:
                    score += len(meaningful_words) * 0.5
                
                # Question and definition indicators
                if any(word in sentence.lower() for word in ['what', 'how', 'why', 'when', 'where', 'who', 'which']):
                    score += 2  # Questions are very important
                
                if any(word in sentence.lower() for word in ['definition', 'means', 'refers to', 'is defined as', 'is called', 'known as']):
                    score += 2.5  # Definitions are crucial
                
                # Educational content indicators
                if any(word in sentence.lower() for word in ['important', 'key', 'main', 'primary', 'essential', 'fundamental']):
                    score += 1.5
                
                if any(word in sentence.lower() for word in ['example', 'instance', 'case', 'such as', 'for example']):
                    score += 1  # Examples are valuable
                
                # Mathematical or scientific content
                if any(char in sentence for char in ['=', '+', '-', '*', '/', '(', ')', '°', '°C', '°F']):
                    score += 1
                
                sentence_scores.append((score, sentence, i))
            
            # Sort by score and select top sentences
            sentence_scores.sort(key=lambda x: x[0], reverse=True)
            
            # Select sentences to fit within length constraints
            selected_sentences = []
            current_length = 0
            
            # Always include the first sentence if it's important
            if sentence_scores and sentence_scores[0][2] == 0:  # First sentence
                selected_sentences.append((0, sentences[0]))
                current_length += len(sentences[0])
            
            for score, sentence, original_index in sentence_scores:
                # Skip if already included (first sentence)
                if original_index == 0 and selected_sentences:
                    continue
                    
                if current_length + len(sentence) <= max_length:
                    selected_sentences.append((original_index, sentence))
                    current_length += len(sentence)
                    
                    # Continue until we have a good summary, not just minimum
                    if current_length >= min_length and len(selected_sentences) >= 3:
                        # Add a few more sentences if we have space
                        if current_length < max_length * 0.8:  # Use 80% of max length
                            continue
                        else:
                            break
            
            # Sort selected sentences by original order
            selected_sentences.sort(key=lambda x: x[0])
            
            # Create summary
            if selected_sentences:
                summary = '. '.join([s[1] for s in selected_sentences])
                if not summary.endswith('.'):
                    summary += '.'
                return summary
            else:
                # Fallback: return first few sentences
                return '. '.join(sentences[:3]) + '.'
                
        except Exception as e:
            logger.error(f"Intelligent summarization error: {str(e)}")
            # Fallback to simple extraction
            sentences = text.split('.')
            return '. '.join(sentences[:3]) + '.' if len(sentences) > 3 else text
    
    def generate_doubt_solution(self, question, subject, study_materials=None):
        """
        Generate comprehensive AI solution for any student doubt
        
        Args:
            question (str): Student's question with context
            subject (str): Subject area
            study_materials (list): Available study materials (optional)
            
        Returns:
            dict: Solution result with text and metadata
        """
        try:
            logger.info(f"Generating AI solution for {subject} question")
            
            # Generate comprehensive solution
            solution = self._generate_comprehensive_solution(question, subject, study_materials or [])
            
            return {
                'solution': solution,
                'materials_count': len(study_materials) if study_materials else 0,
                'ai_generated': True,
                'model_used': 'intelligent_doubt_resolution'
            }
            
        except Exception as e:
            logger.error(f"Error generating doubt solution: {str(e)}")
            return self._fallback_doubt_solution(question, subject, study_materials or [])
    
    def _generate_comprehensive_solution(self, question, subject, study_materials):
        """Generate comprehensive solution for any doubt"""
        try:
            # Extract the main question from the full query
            lines = question.split('\n')
            main_question = ""
            for line in lines:
                if line.startswith('Question:'):
                    main_question = line.replace('Question:', '').strip()
                    break
            
            if not main_question:
                main_question = question
            
            # Generate solution based on subject and question type
            solution = f"**AI Solution for: {main_question}**\n\n"
            solution += f"**Subject: {subject}**\n\n"
            
            # Generate subject-specific solution
            if subject.lower() in ['mathematics', 'math']:
                solution += self._generate_math_solution(main_question, study_materials)
            elif subject.lower() in ['physics']:
                solution += self._generate_physics_solution(main_question, study_materials)
            elif subject.lower() in ['chemistry']:
                solution += self._generate_chemistry_solution(main_question, study_materials)
            elif subject.lower() in ['biology']:
                solution += self._generate_biology_solution(main_question, study_materials)
            elif subject.lower() in ['english']:
                solution += self._generate_english_solution(main_question, study_materials)
            else:
                solution += self._generate_general_solution(main_question, study_materials)
            
            # Add study materials reference if available
            if study_materials:
                solution += f"\n\n**📚 Additional Resources from Your Study Materials:**\n"
                for i, material in enumerate(study_materials[:2], 1):
                    solution += f"{i}. **{material['title']}**: "
                    if material.get('ai_summary'):
                        solution += f"{material['ai_summary'][:150]}...\n"
                    else:
                        solution += f"{material['content'][:150]}...\n"
            
            solution += f"\n*This comprehensive solution is generated by AI to help you understand the concept better.*"
            
            return solution
            
        except Exception as e:
            logger.error(f"Error in comprehensive solution generation: {str(e)}")
            return self._fallback_doubt_solution(question, subject, study_materials)
    
    def _generate_math_solution(self, question, study_materials):
        """Generate mathematics-specific solution"""
        solution = "**Mathematical Solution:**\n\n"
        
        # Common math topics and their solutions
        if any(word in question.lower() for word in ['quadratic', 'equation']):
            solution += "For quadratic equations, use the formula: x = (-b ± √(b² - 4ac)) / 2a\n"
            solution += "Steps:\n1. Identify coefficients a, b, c\n2. Substitute into formula\n3. Simplify\n4. Check your answer\n\n"
        elif any(word in question.lower() for word in ['algebra', 'solve']):
            solution += "Algebraic problem solving steps:\n1. Identify the unknown variable\n2. Set up the equation\n3. Isolate the variable\n4. Solve and verify\n\n"
        elif any(word in question.lower() for word in ['geometry', 'triangle', 'circle']):
            solution += "Geometric problem approach:\n1. Draw the figure\n2. Identify given information\n3. Apply relevant formulas\n4. Calculate step by step\n\n"
        else:
            solution += "General math problem solving:\n1. Read the problem carefully\n2. Identify what's given and what's needed\n3. Choose appropriate method\n4. Solve step by step\n5. Check your answer\n\n"
        
        return solution
    
    def _generate_physics_solution(self, question, study_materials):
        """Generate physics-specific solution"""
        solution = "**Physics Solution:**\n\n"
        
        if any(word in question.lower() for word in ['force', 'motion', 'velocity']):
            solution += "For motion problems:\n1. Identify the type of motion\n2. List given quantities\n3. Choose appropriate equations\n4. Solve for unknowns\n5. Check units and reasonableness\n\n"
        elif any(word in question.lower() for word in ['energy', 'work', 'power']):
            solution += "Energy problems:\n1. Identify energy types involved\n2. Apply conservation of energy\n3. Use work-energy theorem if needed\n4. Calculate step by step\n\n"
        else:
            solution += "General physics approach:\n1. Draw a diagram\n2. List given and unknown quantities\n3. Choose relevant equations\n4. Substitute and solve\n5. Check units and physics principles\n\n"
        
        return solution
    
    def _generate_chemistry_solution(self, question, study_materials):
        """Generate chemistry-specific solution"""
        solution = "**Chemistry Solution:**\n\n"
        
        if any(word in question.lower() for word in ['mole', 'molar', 'concentration']):
            solution += "Mole calculations:\n1. Write the balanced equation\n2. Convert given quantities to moles\n3. Use mole ratios from equation\n4. Convert to required units\n\n"
        elif any(word in question.lower() for word in ['reaction', 'balance']):
            solution += "Chemical reactions:\n1. Identify reactants and products\n2. Balance the equation\n3. Determine limiting reactant\n4. Calculate theoretical yield\n\n"
        else:
            solution += "General chemistry approach:\n1. Identify the type of problem\n2. List given information\n3. Choose appropriate formulas\n4. Solve step by step\n5. Check significant figures\n\n"
        
        return solution
    
    def _generate_biology_solution(self, question, study_materials):
        """Generate biology-specific solution"""
        solution = "**Biology Solution:**\n\n"
        
        if any(word in question.lower() for word in ['cell', 'membrane', 'organelle']):
            solution += "Cell biology concepts:\n1. Identify the cell structure involved\n2. Explain its function\n3. Relate to cellular processes\n4. Connect to larger biological systems\n\n"
        elif any(word in question.lower() for word in ['evolution', 'natural selection']):
            solution += "Evolution concepts:\n1. Identify the evolutionary process\n2. Explain mechanisms involved\n3. Provide evidence\n4. Connect to current understanding\n\n"
        else:
            solution += "General biology approach:\n1. Identify the biological concept\n2. Explain the mechanism\n3. Provide examples\n4. Connect to broader biological principles\n\n"
        
        return solution
    
    def _generate_english_solution(self, question, study_materials):
        """Generate English-specific solution"""
        solution = "**English Solution:**\n\n"
        
        if any(word in question.lower() for word in ['grammar', 'sentence', 'tense']):
            solution += "Grammar help:\n1. Identify the grammar rule\n2. Explain the correct usage\n3. Provide examples\n4. Practice with similar sentences\n\n"
        elif any(word in question.lower() for word in ['essay', 'writing', 'paragraph']):
            solution += "Writing guidance:\n1. Plan your structure\n2. Use clear topic sentences\n3. Provide supporting evidence\n4. Conclude effectively\n\n"
        else:
            solution += "General English approach:\n1. Understand the question\n2. Plan your response\n3. Use clear language\n4. Check grammar and spelling\n\n"
        
        return solution
    
    def _generate_general_solution(self, question, study_materials):
        """Generate general solution for any subject"""
        solution = "**General Solution:**\n\n"
        solution += "Here's a systematic approach to your question:\n\n"
        solution += "1. **Understand the Problem**: Break down what you're being asked\n"
        solution += "2. **Gather Information**: Use what you know about the topic\n"
        solution += "3. **Apply Knowledge**: Use relevant concepts and principles\n"
        solution += "4. **Solve Step by Step**: Work through the problem systematically\n"
        solution += "5. **Verify Your Answer**: Check if your solution makes sense\n\n"
        solution += "**Key Concepts to Consider:**\n"
        solution += "- Review fundamental principles in this subject\n"
        solution += "- Look for patterns or similar problems you've solved\n"
        solution += "- Don't hesitate to ask for clarification if needed\n\n"
        
        return solution
    
    def _fallback_doubt_solution(self, question, subject, study_materials):
        """Fallback solution when AI generation fails"""
        solution = f"**Solution for: {question}**\n\n"
        solution += f"**Subject: {subject}**\n\n"
        solution += "I understand your question about this topic. Here's a helpful approach:\n\n"
        solution += "1. **Break down the problem** into smaller parts\n"
        solution += "2. **Use your textbook** and class notes as references\n"
        solution += "3. **Practice similar problems** to build understanding\n"
        solution += "4. **Ask your teacher** for additional clarification\n\n"
        
        if study_materials:
            solution += "**Available Study Materials:**\n"
            for material in study_materials[:2]:
                solution += f"- {material['title']}\n"
        
        solution += "\n*This is a general guidance. For specific help, please consult your teacher.*"
        
        return {
            'solution': solution,
            'materials_count': len(study_materials),
            'ai_generated': False,
            'model_used': 'fallback_guidance'
        }
    
    def _fallback_summarization(self, text):
        """Fallback summarization when AI model is not available"""
        logger.warning("Using fallback summarization method")
        
        # Simple extractive summarization
        sentences = [s.strip() for s in text.split('.') if s.strip()]
        
        if len(sentences) <= 3:
            summary = text
        else:
            # Take first, middle, and last sentences
            selected = [
                sentences[0],
                sentences[len(sentences)//2] if len(sentences) > 2 else sentences[1] if len(sentences) > 1 else "",
                sentences[-1]
            ]
            summary = '. '.join([s for s in selected if s])
        
        compression_ratio = round((1 - (len(summary) / len(text))) * 100, 2)
        
        return {
            'summary': summary,
            'original_length': len(text),
            'summary_length': len(summary),
            'compression_ratio': f"{compression_ratio}%",
            'ai_generated': False,
            'model_used': 'fallback'
        }

# Global instance
ai_service = AISummarizationService()
