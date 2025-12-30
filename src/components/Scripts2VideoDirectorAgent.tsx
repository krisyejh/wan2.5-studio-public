import { useState, useEffect } from 'react';
import type {
  Script2CharacterOutput,
  BackgroundInfo,
  CharacterWithPic,
} from '../types/agents';
import {
  callScript2Character,
  callScript2Shots,
  callShot2Video,
  pollAllVideoTasks,
  regenerateBackgroundImage,
  regenerateCharacterImage,
  regenerateStoryboardImage,
  generateHTMLExport,
  downloadHTML,
} from '../services/scripts2videoApi';
import { CacheManager } from '../utils/cacheManager';
import './Scripts2VideoDirectorAgent.css';

type WorkflowStage = 'config' | 'stage1' | 'editing' | 'stage2' | 'storyboard-editing' | 'stage3' | 'complete';

export function Scripts2VideoDirectorAgent() {
  // Application IDs
  const [script2CharAppId, setScript2CharAppId] = useState('12063ae0c2dc4b3ba73e6418d387dae7');
  const [script2ShotsAppId, setScript2ShotsAppId] = useState('c7caa0218cad489695ff9ea0476be46d');
  const [shot2VideoAppId, setShot2VideoAppId] = useState('dc1c27f3359840068b5c8ecfd76c2598');
  
  // Script input
  const [scriptInput, setScriptInput] = useState('');
  const [defaultScriptLoaded, setDefaultScriptLoaded] = useState(false);
  
  // Workflow state
  const [currentStage, setCurrentStage] = useState<WorkflowStage>('config');
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  
  // Stage 1 outputs
  const [stage1Output, setStage1Output] = useState<Script2CharacterOutput | null>(null);
  
  // Editable versions
  const [editedSummary, setEditedSummary] = useState('');
  const [editedScripts, setEditedScripts] = useState<string[]>([]);
  const [editedBackgrounds, setEditedBackgrounds] = useState<BackgroundInfo[]>([]);
  const [editedCharacters, setEditedCharacters] = useState<CharacterWithPic[]>([]);
  
  // Stage 2 config and output
  const [pictureStyle, setPictureStyle] = useState('realistic cinematic');
  const [storyboardImages, setStoryboardImages] = useState<string[]>([]);
  
  // Stage 3 output
  const [videoUrls, setVideoUrls] = useState<(string | null)[]>([]);
  
  // Regeneration modals
  const [regeneratingItem, setRegeneratingItem] = useState<{
    type: 'background' | 'character' | 'storyboard';
    index: number;
  } | null>(null);
  const [regenerationPrompt, setRegenerationPrompt] = useState('');
  const [selectedCharacters, setSelectedCharacters] = useState<number[]>([]);
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [regeneratedImageUrl, setRegeneratedImageUrl] = useState<string | null>(null);
  
  // Image view modal
  const [viewingImage, setViewingImage] = useState<{
    url: string;
    title: string;
  } | null>(null);

  // Load default script
  useEffect(() => {
    if (!defaultScriptLoaded) {
      loadDefaultScript();
    }
  }, [defaultScriptLoaded]);

  const loadDefaultScript = async () => {
    try {
      const response = await fetch('/agents/scripts2video/scripts-穿成凶手我靠验尸洗白part01_第1-5章_剧本.json');
      if (response.ok) {
        const json = await response.json();
        setScriptInput(JSON.stringify(json, null, 2));
        setDefaultScriptLoaded(true);
      }
    } catch (e) {
      console.warn('Failed to load default script:', e);
    }
  };

  const handleAppIdFocus = (setter: React.Dispatch<React.SetStateAction<string>>, placeholder: string) => {
    return (e: React.FocusEvent<HTMLInputElement>) => {
      if (!e.target.value || e.target.value === placeholder) {
        setter(placeholder);
      }
    };
  };

  const addProgress = (msg: string) => {
    setProgress(prev => [...prev, `[${new Date().toLocaleTimeString()}] ${msg}`]);
  };

  const handleLaunchAgent = async () => {
    if (!scriptInput.trim()) {
      setError('Please provide a film script');
      return;
    }

    setIsProcessing(true);
    setError(null);
    setProgress([]);
    setCurrentStage('stage1');

    try {
      // Stage 1: Script2Character
      addProgress('Starting Stage 1: Script2Character workflow...');
      const output = await callScript2Character(
        script2CharAppId,
        scriptInput,
        addProgress,
        (err) => setError(err.message)
      );

      setStage1Output(output);
      setEditedSummary(output.storySummary);
      setEditedScripts(output.storyScripts);
      setEditedBackgrounds(output.backgroundInfoPics);
      setEditedCharacters(output.characterWithPics);
      
      // Save backgrounds to cache
      output.backgroundInfoPics.forEach((bg, idx) => {
        CacheManager.add({
          url: bg.image,
          type: 'image',
          source: 'agents',
          sourceName: 'Scripts2Video - Background',
          timestamp: Date.now() + idx,
          prompt: `${bg.location}: ${bg.environment}`,
          metadata: {
            location: bg.location,
            environment: bg.environment,
            decoration: bg.decoration,
          },
        });
      });
      
      // Save characters to cache
      output.characterWithPics.forEach((char, idx) => {
        CacheManager.add({
          url: char.image,
          type: 'image',
          source: 'agents',
          sourceName: 'Scripts2Video - Character',
          timestamp: Date.now() + idx + 100, // Offset to keep order
          prompt: `${char.name}: ${char.character_design || char.personality}`,
          metadata: {
            name: char.name,
            character_design: char.character_design,
            personality: char.personality,
            appearance: char.appearance,
          },
        });
      });
      
      addProgress('✅ Stage 1 completed successfully!');
      setCurrentStage('editing');
    } catch (err) {
      console.error('Stage 1 error:', err);
      setError(err instanceof Error ? err.message : 'Stage 1 failed');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleGenerateStoryboards = async () => {
    if (!pictureStyle.trim()) {
      setError('Please specify picture style');
      return;
    }

    setIsProcessing(true);
    setError(null);
    setCurrentStage('stage2');

    try {
      addProgress('Starting Stage 2: Script2Shots workflow...');
      const images = await callScript2Shots(
        {
          appId: script2ShotsAppId,
          storySummary: editedSummary,
          storyScripts: editedScripts,
          backgroundInfoPics: editedBackgrounds,
          characterWithPics: editedCharacters,
          pictureStyle,
        },
        addProgress,
        (err) => setError(err.message)
      );

      setStoryboardImages(images);
      console.log('[Scripts2VideoDirector] Setting storyboardImages:', images);
      console.log('[Scripts2VideoDirector] storyboardImages count:', images.length);
      
      // Save storyboard images to cache
      images.forEach((imageUrl, idx) => {
        CacheManager.add({
          url: imageUrl,
          type: 'image',
          source: 'agents',
          sourceName: 'Scripts2Video - Storyboard',
          timestamp: Date.now() + idx,
          prompt: `Storyboard ${idx + 1}${editedScripts[idx] ? `: ${editedScripts[idx].substring(0, 100)}...` : ''}`,
          metadata: {
            storyboardIndex: idx + 1,
            script: editedScripts[idx],
            pictureStyle,
          },
        });
      });
      
      addProgress('✅ Stage 2 completed successfully!');
      setCurrentStage('storyboard-editing');
    } catch (err) {
      console.error('Stage 2 error:', err);
      setError(err instanceof Error ? err.message : 'Stage 2 failed');
      setCurrentStage('editing');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleGenerateVideos = async () => {
    setIsProcessing(true);
    setError(null);
    setCurrentStage('stage3');

    try {
      addProgress('Starting Stage 3: Shot2Video workflow...');
      const taskIds = await callShot2Video(
        {
          appId: shot2VideoAppId,
          shotImages: storyboardImages,
          storySummary: editedSummary,
          storyScripts: editedScripts,
          pictureStyle,
        },
        addProgress,
        (err) => setError(err.message)
      );

      addProgress(`Received ${taskIds.length} video tasks. Starting polling...`);
      
      // Initialize video URLs array with undefined (not started)
      const initialVideos = new Array(taskIds.length).fill(undefined);
      setVideoUrls(initialVideos);

      // Poll all tasks and update UI as each completes
      const results = await pollAllVideoTasks(
        taskIds,
        addProgress,
        (videoUrl, index) => {
          setVideoUrls(prev => {
            const updated = [...prev];
            updated[index] = videoUrl;
            return updated;
          });
          
          // Save video to cache immediately when it completes
          CacheManager.add({
            url: videoUrl,
            type: 'video',
            source: 'agents',
            sourceName: 'Scripts2Video - Video',
            timestamp: Date.now() + index,
            prompt: `Video ${index + 1}${editedScripts[index] ? `: ${editedScripts[index].substring(0, 100)}...` : ''}`,
            metadata: {
              videoIndex: index + 1,
              script: editedScripts[index],
              storyboardImage: storyboardImages[index],
              pictureStyle,
            },
          });
        }
      );
      
      // Update with final results (including nulls for failed tasks)
      setVideoUrls(results);

      addProgress('✅ Stage 3 completed! All video tasks finished.');
      setCurrentStage('complete');
    } catch (err) {
      console.error('Stage 3 error:', err);
      setError(err instanceof Error ? err.message : 'Stage 3 failed');
      setCurrentStage('storyboard-editing');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleRegenerateImage = async () => {
    if (!regeneratingItem) return;

    setIsRegenerating(true);
    setError(null);
    setRegeneratedImageUrl(null);

    try {
      let newImageUrl: string;

      if (regeneratingItem.type === 'background') {
        addProgress('Regenerating background image...');
        newImageUrl = await regenerateBackgroundImage(regenerationPrompt, addProgress);
        setRegeneratedImageUrl(newImageUrl);
      } else if (regeneratingItem.type === 'character') {
        addProgress('Regenerating character image...');
        newImageUrl = await regenerateCharacterImage(regenerationPrompt, addProgress);
        setRegeneratedImageUrl(newImageUrl);
      } else {
        // storyboard
        addProgress('Regenerating storyboard image...');
        const charImages = selectedCharacters.map(idx => editedCharacters[idx].image);
        newImageUrl = await regenerateStoryboardImage(
          charImages,
          regenerationPrompt,
          addProgress
        );
        setRegeneratedImageUrl(newImageUrl);
      }

      addProgress('✅ Image regenerated successfully!');
    } catch (err) {
      console.error('Regeneration error:', err);
      setError(err instanceof Error ? err.message : 'Image regeneration failed');
    } finally {
      setIsRegenerating(false);
    }
  };

  const handleConfirmRegeneration = () => {
    if (!regeneratingItem || !regeneratedImageUrl) return;

    // Apply the regenerated image
    if (regeneratingItem.type === 'background') {
      const bgIndex = regeneratingItem.index;
      setEditedBackgrounds(prev => {
        const updated = [...prev];
        updated[bgIndex].image = regeneratedImageUrl;
        return updated;
      });
      
      // Save regenerated background to cache
      const bg = editedBackgrounds[bgIndex];
      CacheManager.add({
        url: regeneratedImageUrl,
        type: 'image',
        source: 'agents',
        sourceName: 'Scripts2Video - Background (Regenerated)',
        timestamp: Date.now(),
        prompt: `${bg.location}: ${regenerationPrompt || bg.environment}`,
        metadata: {
          location: bg.location,
          environment: bg.environment,
          decoration: bg.decoration,
          regenerated: true,
          customPrompt: regenerationPrompt,
        },
      });
    } else if (regeneratingItem.type === 'character') {
      const charIndex = regeneratingItem.index;
      setEditedCharacters(prev => {
        const updated = [...prev];
        updated[charIndex].image = regeneratedImageUrl;
        return updated;
      });
      
      // Save regenerated character to cache
      const char = editedCharacters[charIndex];
      CacheManager.add({
        url: regeneratedImageUrl,
        type: 'image',
        source: 'agents',
        sourceName: 'Scripts2Video - Character (Regenerated)',
        timestamp: Date.now(),
        prompt: `${char.name}: ${regenerationPrompt || char.character_design || char.personality}`,
        metadata: {
          name: char.name,
          character_design: char.character_design,
          personality: char.personality,
          appearance: char.appearance,
          regenerated: true,
          customPrompt: regenerationPrompt,
        },
      });
    } else {
      const storyIndex = regeneratingItem.index;
      setStoryboardImages(prev => {
        const updated = [...prev];
        updated[storyIndex] = regeneratedImageUrl;
        return updated;
      });
      
      // Save regenerated storyboard to cache
      CacheManager.add({
        url: regeneratedImageUrl,
        type: 'image',
        source: 'agents',
        sourceName: 'Scripts2Video - Storyboard (Regenerated)',
        timestamp: Date.now(),
        prompt: `Storyboard ${storyIndex + 1}: ${regenerationPrompt || (editedScripts[storyIndex]?.substring(0, 100) + '...')}`,
        metadata: {
          storyboardIndex: storyIndex + 1,
          script: editedScripts[storyIndex],
          regenerated: true,
          customPrompt: regenerationPrompt,
          selectedCharacters: selectedCharacters.map(idx => editedCharacters[idx].name),
        },
      });
    }

    addProgress('✅ Image updated successfully!');
    closeRegenerationModal();
  };

  const openRegenerationModal = (type: 'background' | 'character' | 'storyboard', index: number) => {
    setRegeneratingItem({ type, index });
    setRegenerationPrompt('');
    setSelectedCharacters([]);
    setRegeneratedImageUrl(null);
  };

  const closeRegenerationModal = () => {
    setRegeneratingItem(null);
    setRegenerationPrompt('');
    setSelectedCharacters([]);
    setRegeneratedImageUrl(null);
  };

  const handleDownloadHTML = () => {
    const html = generateHTMLExport(
      editedSummary,
      editedCharacters,
      editedBackgrounds,
      editedScripts,
      storyboardImages,
      videoUrls
    );
    downloadHTML(html);
    addProgress('✅ HTML exported successfully!');
  };

  return (
    <div className="scripts2video-agent">
      <div className="agent-header">
        <h2>🎬 Scripts2Video Director</h2>
        <p>Complete AI workflow from film scripts to final videos</p>
      </div>

      {/* Configuration Stage */}
      {currentStage === 'config' && (
        <div className="config-section">
          <div className="form-group">
            <label>Script2Character Application ID</label>
            <input
              type="text"
              value={script2CharAppId}
              onChange={(e) => setScript2CharAppId(e.target.value)}
              onFocus={handleAppIdFocus(setScript2CharAppId, '12063ae0c2dc4b3ba73e6418d387dae7')}
              placeholder="12063ae0c2dc4b3ba73e6418d387dae7"
              disabled={isProcessing}
            />
          </div>

          <div className="form-group">
            <label>Script2Shots Application ID</label>
            <input
              type="text"
              value={script2ShotsAppId}
              onChange={(e) => setScript2ShotsAppId(e.target.value)}
              onFocus={handleAppIdFocus(setScript2ShotsAppId, 'c7caa0218cad489695ff9ea0476be46d')}
              placeholder="c7caa0218cad489695ff9ea0476be46d"
              disabled={isProcessing}
            />
          </div>

          <div className="form-group">
            <label>Shot2Video Application ID</label>
            <input
              type="text"
              value={shot2VideoAppId}
              onChange={(e) => setShot2VideoAppId(e.target.value)}
              onFocus={handleAppIdFocus(setShot2VideoAppId, 'dc1c27f3359840068b5c8ecfd76c2598')}
              placeholder="dc1c27f3359840068b5c8ecfd76c2598"
              disabled={isProcessing}
            />
          </div>

          <div className="form-group">
            <label>Film Script (JSON)</label>
            <textarea
              value={scriptInput}
              onChange={(e) => setScriptInput(e.target.value)}
              onFocus={() => {
                if (!scriptInput && defaultScriptLoaded) {
                  // Auto-populate was already done
                }
              }}
              placeholder="Film script JSON will be loaded automatically..."
              rows={15}
              disabled={isProcessing}
              className="script-input"
            />
          </div>

          <button
            onClick={handleLaunchAgent}
            disabled={isProcessing || !scriptInput.trim()}
            className="launch-btn"
          >
            {isProcessing ? '🔄 Processing...' : '🚀 Launch Agent'}
          </button>
        </div>
      )}

      {/* Stage 1 Output & Editing */}
      {(currentStage === 'editing' || currentStage === 'stage2' || currentStage === 'storyboard-editing' || currentStage === 'stage3' || currentStage === 'complete') && stage1Output && (
        <div className="stage1-output">
          <h3>📖 Story Summary</h3>
          <textarea
            value={editedSummary}
            onChange={(e) => setEditedSummary(e.target.value)}
            disabled={currentStage !== 'editing'}
            rows={5}
            className="summary-edit"
          />

          <h3>🏞️ Backgrounds</h3>
          <div className="grid">
            {editedBackgrounds.map((bg, idx) => (
              <div key={idx} className="card image-card">
                <p><strong>Location:</strong> {bg.location}</p>
                <p><strong>Environment:</strong> {bg.environment}</p>
                <p><strong>Decoration:</strong> {bg.decoration}</p>
                <div className="image-container">
                  <img src={bg.image} alt={bg.location} />
                  <button 
                    className="view-image-btn"
                    onClick={() => setViewingImage({ url: bg.image, title: `Background: ${bg.location}` })}
                  >
                    👁️ View
                  </button>
                </div>
                {currentStage === 'editing' && (
                  <button
                    onClick={() => openRegenerationModal('background', idx)}
                    className="regenerate-btn"
                  >
                    🔄 Regenerate
                  </button>
                )}
              </div>
            ))}
          </div>

          <h3>👥 Characters</h3>
          <div className="grid">
            {editedCharacters.map((char, idx) => (
              <div key={idx} className="card image-card">
                <h4>{char.name}</h4>
                {char.character_design && (
                  <p className="character-design"><strong>Design:</strong> {char.character_design}</p>
                )}
                {char.personality && <p><strong>Personality:</strong> {char.personality}</p>}
                {char.appearance && <p><strong>Appearance:</strong> {char.appearance}</p>}
                <div className="image-container">
                  <img src={char.image} alt={char.name} />
                  <button 
                    className="view-image-btn"
                    onClick={() => setViewingImage({ url: char.image, title: `Character: ${char.name}` })}
                  >
                    👁️ View
                  </button>
                </div>
                {currentStage === 'editing' && (
                  <button
                    onClick={() => openRegenerationModal('character', idx)}
                    className="regenerate-btn"
                  >
                    🔄 Regenerate
                  </button>
                )}
              </div>
            ))}
          </div>

          <h3>📝 Script Entries</h3>
          <div className="scripts-list">
            {editedScripts.map((script, idx) => {
              console.log(`[Scripts2VideoDirector] Rendering script ${idx}, has storyboard:`, !!storyboardImages[idx]);
              return (
              <div key={idx} className="script-entry">
                <h4>Script {idx + 1}</h4>
                <textarea
                  value={script}
                  onChange={(e) => {
                    const updated = [...editedScripts];
                    updated[idx] = e.target.value;
                    setEditedScripts(updated);
                  }}
                  disabled={currentStage !== 'editing'}
                  rows={3}
                />
                {storyboardImages[idx] && (
                  <div className="storyboard-preview">
                    <h5>Storyboard:</h5>
                    <div className="image-container">
                      <img src={storyboardImages[idx]} alt={`Storyboard ${idx + 1}`} />
                      <button 
                        className="view-image-btn"
                        onClick={() => setViewingImage({ url: storyboardImages[idx], title: `Storyboard ${idx + 1}` })}
                      >
                        👁️ View
                      </button>
                    </div>
                    {currentStage === 'storyboard-editing' && (
                      <button
                        onClick={() => openRegenerationModal('storyboard', idx)}
                        className="regenerate-btn"
                      >
                        🔄 Regenerate
                      </button>
                    )}
                  </div>
                )}
                {videoUrls[idx] !== undefined && (
                  <div className="video-preview">
                    <h5>Video:</h5>
                    {videoUrls[idx] ? (
                      <video controls>
                        <source src={videoUrls[idx]!} type="video/mp4" />
                      </video>
                    ) : (
                      <div className="video-failed">
                        <span className="error-icon">⚠️</span>
                        <p>Video generation failed for this script</p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
            })}
          </div>

          {currentStage === 'editing' && (
            <div className="stage-actions">
              <div className="form-group">
                <label>Picture Style</label>
                <input
                  type="text"
                  value={pictureStyle}
                  onChange={(e) => setPictureStyle(e.target.value)}
                  placeholder="日式新海诚风（参考《天气之子》色彩，画面通透感 80%）"
                />
              </div>
              <button
                onClick={handleGenerateStoryboards}
                disabled={isProcessing}
                className="action-btn"
              >
                {isProcessing ? '🔄 Generating...' : '🎨 Go On Generate Storyboards'}
              </button>
            </div>
          )}

          {currentStage === 'storyboard-editing' && (
            <div className="stage-actions">
              <button
                onClick={handleGenerateVideos}
                disabled={isProcessing}
                className="action-btn"
              >
                {isProcessing ? '🔄 Generating...' : '🎬 Generate Videos'}
              </button>
            </div>
          )}

          {currentStage === 'complete' && (
            <div className="stage-actions">
              <button
                onClick={handleDownloadHTML}
                className="action-btn export-btn"
              >
                📥 Generate and Download HTML
              </button>
            </div>
          )}
        </div>
      )}

      {/* Progress Log */}
      {progress.length > 0 && (
        <div className="progress-section">
          <h3>Progress Log</h3>
          <div className="progress-log">
            {progress.map((msg, idx) => (
              <div key={idx} className="progress-message">{msg}</div>
            ))}
          </div>
        </div>
      )}

      {/* Error Display */}
      {error && (
        <div className="error-message">
          <span className="error-icon">⚠️</span>
          {error}
        </div>
      )}

      {/* Regeneration Modal */}
      {regeneratingItem && (
        <div className="modal-overlay" onClick={closeRegenerationModal}>
          <div className="modal-content modal-regenerate" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>🔄 Regenerate Image</h3>
            </div>
            
            <div className="modal-body">
              {/* Left Panel - Input */}
              <div className="modal-left">
                {regeneratingItem.type === 'storyboard' && (
                  <div className="form-group">
                    <label>Select Character References (Optional, up to 2)</label>
                    <div className="character-selector">
                      {editedCharacters.map((char, idx) => (
                        <label key={idx} className="character-option">
                          <input
                            type="checkbox"
                            checked={selectedCharacters.includes(idx)}
                            onChange={(e) => {
                              if (e.target.checked && selectedCharacters.length < 2) {
                                setSelectedCharacters([...selectedCharacters, idx]);
                              } else if (!e.target.checked) {
                                setSelectedCharacters(selectedCharacters.filter(i => i !== idx));
                              }
                            }}
                            disabled={!selectedCharacters.includes(idx) && selectedCharacters.length >= 2}
                          />
                          <img src={char.image} alt={char.name} className="char-thumb" />
                          <span>{char.name}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}

                <div className="form-group">
                  <label>Prompt</label>
                  <textarea
                    value={regenerationPrompt}
                    onChange={(e) => setRegenerationPrompt(e.target.value)}
                    placeholder="Describe the image you want to generate...\n\nExample: A beautiful sunset landscape with mountains in the background, golden hour lighting, cinematic, 4k"
                    rows={12}
                    className="prompt-textarea"
                  />
                </div>

                <div className="modal-actions">
                  <button
                    onClick={handleRegenerateImage}
                    disabled={isRegenerating || !regenerationPrompt.trim()}
                    className="action-btn"
                  >
                    {isRegenerating ? '🔄 Generating...' : '✨ Regenerate'}
                  </button>
                  {regeneratedImageUrl && (
                    <button
                      onClick={handleConfirmRegeneration}
                      disabled={isRegenerating}
                      className="confirm-btn"
                    >
                      ✅ Confirm
                    </button>
                  )}
                  <button
                    onClick={closeRegenerationModal}
                    disabled={isRegenerating}
                    className="cancel-btn"
                  >
                    Close
                  </button>
                </div>
              </div>

              {/* Right Panel - Preview */}
              <div className="modal-right">
                <label>Preview</label>
                <div className="image-preview">
                  {regeneratedImageUrl ? (
                    <img src={regeneratedImageUrl} alt="Regenerated" className="preview-image" />
                  ) : (
                    <div className="preview-placeholder">
                      {isRegenerating ? (
                        <>
                          <div className="loading-spinner"></div>
                          <p>Generating image...</p>
                        </>
                      ) : (
                        <>
                          <span className="placeholder-icon">🖼️</span>
                          <p>Generated image will appear here</p>
                        </>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      
      {/* Image View Modal */}
      {viewingImage && (
        <div className="modal-overlay" onClick={() => setViewingImage(null)}>
          <div className="modal-content modal-image-view" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{viewingImage.title}</h3>
              <button className="close-btn" onClick={() => setViewingImage(null)}>✕</button>
            </div>
            <div className="modal-body image-view-body">
              <img src={viewingImage.url} alt={viewingImage.title} className="full-image" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
