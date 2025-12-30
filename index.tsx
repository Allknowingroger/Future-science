
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

import { GoogleGenAI, Type } from "@google/genai";

// Initialize the GoogleGenAI client
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

// Get DOM elements
const conceptGrid = document.getElementById('concept-grid');
const refreshBtn = document.getElementById('refresh-btn') as HTMLButtonElement;
const modal = document.getElementById('concept-modal');
const modalOverlay = document.getElementById('modal-overlay');
const modalCloseBtn = document.getElementById('modal-close-btn');
const modalImage = document.getElementById('modal-image') as HTMLImageElement;
const modalTitle = document.getElementById('modal-title');
const modalDescription = document.getElementById('modal-description');

/**
 * Sets the loading state of the application.
 * @param {boolean} isLoading - Whether the application is in a loading state.
 */
const setLoading = (isLoading: boolean) => {
    if (!conceptGrid || !refreshBtn) return;
    if (isLoading) {
        conceptGrid.innerHTML = '<div class="loading">Decoding the future...</div>';
        refreshBtn.disabled = true;
    } else {
        conceptGrid.innerHTML = '';
        refreshBtn.disabled = false;
    }
};

/**
 * Creates an HTML card element for a given scientific concept.
 * @param {object} concept - The concept object containing title and description.
 * @param {string} imageUrl - The URL of the generated image for the concept.
 * @returns {HTMLElement} The created card element.
 */
const createConceptCard = (concept: { concept: string; description: string; }, imageUrl: string) => {
    const card = document.createElement('div');
    card.className = 'concept-card';

    const image = document.createElement('img');
    image.src = imageUrl;
    image.alt = `Artistic representation of ${concept.concept}`;
    image.className = 'concept-image';

    const content = document.createElement('div');
    content.className = 'concept-content';

    const title = document.createElement('div');
    title.className = 'concept-title';
    title.textContent = concept.concept;

    const description = document.createElement('p');
    description.className = 'concept-description';
    description.textContent = concept.description;

    const link = document.createElement('button');
    link.className = 'concept-link';
    link.textContent = 'Explore Concept';
    link.addEventListener('click', () => openModal(concept, imageUrl));

    content.append(title, description, link);
    card.append(image, content);

    return card;
};

/**
 * Generates concepts and their corresponding images, then displays them in the grid.
 */
async function generateAndDisplayConcepts() {
    if (!conceptGrid || !refreshBtn) return;

    setLoading(true);

    try {
        const conceptSchema = {
            type: Type.OBJECT,
            properties: {
                concepts: {
                    type: Type.ARRAY,
                    items: {
                        type: Type.OBJECT,
                        properties: {
                            concept: { type: Type.STRING, description: 'The name of the cutting-edge scientific concept.' },
                            description: { type: Type.STRING, description: 'A brief, exciting description of the concept.' },
                        },
                        required: ['concept', 'description']
                    }
                }
            },
            required: ['concepts']
        };

        const conceptResponse = await ai.models.generateContent({
            model: 'gemini-3-flash-preview',
            contents: 'Generate a list of 20 highly imaginative, plausible yet fictional scientific concepts from a far-future advanced civilization. Focus on variety: biology, physics, computing, and social structures.',
            config: {
                responseMimeType: 'application/json',
                responseSchema: conceptSchema,
            }
        });

        const responseJson = JSON.parse(conceptResponse.text);
        const concepts: { concept: string; description:string; }[] = responseJson.concepts;

        const imagePromises = concepts.map(c =>
            ai.models.generateImages({
                model: 'imagen-4.0-generate-001',
                prompt: `A hyper-realistic, high-fidelity scientific illustration of ${c.concept}. Style: clean, modern, white background or soft laboratory lighting. ${c.description}`,
                config: {
                    numberOfImages: 1,
                    outputMimeType: 'image/jpeg',
                    aspectRatio: '4:3',
                }
            }).catch(err => {
                console.error(`Failed to generate image for "${c.concept}":`, err);
                return null;
            })
        );
        
        const imageGenerationResults = await Promise.all(imagePromises);

        setLoading(false);
        
        concepts.forEach((concept, index) => {
            const imageResponse = imageGenerationResults[index];
            const imageUrl = imageResponse
                ? `data:image/jpeg;base64,${imageResponse.generatedImages[0].image.imageBytes}`
                : 'https://via.placeholder.com/400x300.png?text=Image+Unavailable';
            
            const card = createConceptCard(concept, imageUrl);
            conceptGrid.appendChild(card);
        });

    } catch (error) {
        console.error("Error generating concepts:", error);
        setLoading(false);
        if (conceptGrid) {
            conceptGrid.innerHTML = '<div class="error">The future is temporarily unavailable. Please verify your connection and try again.</div>';
        }
    }
}

/**
 * Opens the modal and fetches detailed information for a concept.
 * @param {object} concept - The concept data.
 * @param {string} imageUrl - The URL of the concept's image.
 */
const openModal = (concept: { concept: string; description: string; }, imageUrl: string) => {
    if (!modal || !modalOverlay || !modalImage || !modalTitle || !modalDescription) return;
    
    modalImage.src = imageUrl;
    modalImage.alt = `Artistic representation of ${concept.concept}`;
    modalTitle.textContent = concept.concept;
    modalDescription.innerHTML = '<p class="loading-dots">Synthesizing detailed research data</p>';

    modal.classList.remove('hidden');
    modalOverlay.classList.remove('hidden');
    document.body.style.overflow = 'hidden'; 

    fetchDetailedDescription(concept);
};

/**
 * Closes the modal view.
 */
const closeModal = () => {
    if (!modal || !modalOverlay) return;

    modal.classList.add('hidden');
    modalOverlay.classList.add('hidden');
    document.body.style.overflow = ''; 
};

/**
 * Fetches and streams a detailed description for the concept into the modal.
 * @param {object} concept - The concept data.
 */
async function fetchDetailedDescription(concept: { concept: string; description: string; }) {
    if (!modalDescription) return;
    
    try {
        const prompt = `Provide a deep technical and philosophical dive into the concept of "${concept.concept}". 
        Include:
        1. "Scientific Foundation": Hypothetical principles.
        2. "Societal Impact": How it changes life.
        3. "Ethical Paradoxes": Challenges for future humanity.
        Context: "${concept.description}"
        Use clean Markdown-style formatting with bold headers.`;
        
        const responseStream = await ai.models.generateContentStream({
            model: 'gemini-3-flash-preview',
            contents: prompt,
        });

        modalDescription.innerHTML = '';
        let fullText = '';
        for await (const chunk of responseStream) {
            fullText += chunk.text;
            // Basic markdown handling for visual appeal
            modalDescription.innerHTML = fullText
                .replace(/\n/g, '<br>')
                .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
        }
    } catch (error) {
        console.error("Error fetching detailed description:", error);
        modalDescription.innerHTML = '<p class="error">Data stream interrupted. Please try again later.</p>';
    }
}


// --- Event Listeners ---
if (refreshBtn) {
    refreshBtn.addEventListener('click', generateAndDisplayConcepts);
}
if (modalCloseBtn) {
    modalCloseBtn.addEventListener('click', closeModal);
}
if (modalOverlay) {
    modalOverlay.addEventListener('click', closeModal);
}
document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && modal && !modal.classList.contains('hidden')) {
        closeModal();
    }
});

// Initial load
generateAndDisplayConcepts();
