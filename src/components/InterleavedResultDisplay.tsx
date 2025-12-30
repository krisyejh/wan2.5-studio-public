import { useApp } from '../context/AppContext';
import { downloadFile, generateDownloadFilename } from '../utils/imageUtils';
import './InterleavedResultDisplay.css';

export function InterleavedResultDisplay() {
  const { state, selectModel, setResult } = useApp();

  if (!state.result || !state.result.interleavedContent) return null;

  const { interleavedContent, metadata } = state.result;

  const handleDownloadImage = async (imageUrl: string, index: number) => {
    try {
      const filename = generateDownloadFilename(metadata.model, 'image', index);
      await downloadFile(imageUrl, filename);
    } catch (error) {
      alert('Failed to download image. Please try again.');
    }
  };

  const handleDownloadAll = async () => {
    const images = interleavedContent.filter(item => item.type === 'image');
    for (let i = 0; i < images.length; i++) {
      if (images[i].image) {
        try {
          await handleDownloadImage(images[i].image!, i);
          // Add a small delay between downloads
          if (i < images.length - 1) {
            await new Promise(resolve => setTimeout(resolve, 500));
          }
        } catch (error) {
          console.error(`Failed to download image ${i + 1}:`, error);
        }
      }
    }
  };

  const handleStartNew = () => {
    setResult(null);
  };

  const handleBackToModels = () => {
    selectModel(null);
  };

  const imageCount = interleavedContent.filter(item => item.type === 'image').length;

  return (
    <div className="interleaved-result-display">
      <div className="back-to-models-container">
        <button onClick={handleBackToModels} className="back-to-models-btn">
          ← Back to Models
        </button>
      </div>
      
      <div className="result-header">
        <h3>Generated Content</h3>
        <p className="result-type-badge">Mixed Text & Images ({imageCount} images)</p>
        <p className="expiration-warning">
          ⚠️ Images expire in 24 hours. Please download to save.
        </p>
      </div>

      <div className="interleaved-content">
        {interleavedContent.map((item, index) => {
          if (item.type === 'text' && item.text) {
            return (
              <div key={index} className="content-text">
                <p>{item.text}</p>
              </div>
            );
          } else if (item.type === 'image' && item.image) {
            const imageIndex = interleavedContent.slice(0, index).filter(i => i.type === 'image').length;
            return (
              <div key={index} className="content-image">
                <img src={item.image} alt={`Generated image ${imageIndex + 1}`} />
                <button 
                  onClick={() => handleDownloadImage(item.image!, imageIndex)} 
                  className="image-download-btn"
                  title="Download this image"
                >
                  ⬇️ Download Image {imageIndex + 1}
                </button>
              </div>
            );
          }
          return null;
        })}
      </div>

      {metadata.prompt && (
        <div className="result-info">
          <p className="result-prompt">
            <strong>Prompt:</strong> {metadata.prompt}
          </p>
        </div>
      )}

      <div className="result-actions">
        {imageCount > 1 && (
          <button onClick={handleDownloadAll} className="download-all-btn">
            ⬇️ Download All Images ({imageCount})
          </button>
        )}
        <button onClick={handleStartNew} className="new-task-btn">
          Start New Generation
        </button>
      </div>
    </div>
  );
}
