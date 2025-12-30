import { useState } from 'react';
import { StoryboardGeneratorAgent } from './StoryboardGeneratorAgent';
import { Story2ScriptsAgent } from './Story2ScriptsAgent';
import { Scripts2VideoDirectorAgent } from './Scripts2VideoDirectorAgent';
import './AgentsSection.css';

export function AgentsSection() {
  const [selectedAgent, setSelectedAgent] = useState<string | null>(null);

  if (selectedAgent === 'storyboard') {
    return (
      <div className="agents-section">
        <button 
          onClick={() => setSelectedAgent(null)} 
          className="back-btn"
          style={{
            marginBottom: '1rem',
            padding: '0.5rem 1rem',
            background: '#667eea',
            color: 'white',
            border: 'none',
            borderRadius: '6px',
            cursor: 'pointer',
            fontWeight: 600,
          }}
        >
          ← Back to Agents
        </button>
        <StoryboardGeneratorAgent />
      </div>
    );
  }

  if (selectedAgent === 'story2scripts') {
    return (
      <div className="agents-section">
        <button 
          onClick={() => setSelectedAgent(null)} 
          className="back-btn"
          style={{
            marginBottom: '1rem',
            padding: '0.5rem 1rem',
            background: '#667eea',
            color: 'white',
            border: 'none',
            borderRadius: '6px',
            cursor: 'pointer',
            fontWeight: 600,
          }}
        >
          ← Back to Agents
        </button>
        <Story2ScriptsAgent />
      </div>
    );
  }

  if (selectedAgent === 'scripts2video') {
    return (
      <div className="agents-section">
        <button 
          onClick={() => setSelectedAgent(null)} 
          className="back-btn"
          style={{
            marginBottom: '1rem',
            padding: '0.5rem 1rem',
            background: '#667eea',
            color: 'white',
            border: 'none',
            borderRadius: '6px',
            cursor: 'pointer',
            fontWeight: 600,
          }}
        >
          ← Back to Agents
        </button>
        <Scripts2VideoDirectorAgent />
      </div>
    );
  }

  return (
    <div className="agents-section">
      <div className="section-header">
        <h2>🤖 AI Agents</h2>
        <p>Intelligent workflow applications for video creation</p>
      </div>
      
      <div className="agent-grid">
        <div className="agent-card">
          <div className="agent-icon">📋</div>
          <h3 className="agent-name">AI Storyboard Generator</h3>
          <p className="agent-description">
            Generate creative storyboard shots for video production using AI workflow
          </p>
          <button 
            className="agent-btn"
            onClick={() => setSelectedAgent('storyboard')}
          >
            Launch Agent
          </button>
        </div>
        
        <div className="agent-card">
          <div className="agent-icon">✍️</div>
          <h3 className="agent-name">Story2Scripts Writer</h3>
          <p className="agent-description">
            Convert novel chapters into screenplay format using AI workflow
          </p>
          <button 
            className="agent-btn"
            onClick={() => setSelectedAgent('story2scripts')}
          >
            Launch Agent
          </button>
        </div>
        
        <div className="agent-card">
          <div className="agent-icon">🎬</div>
          <h3 className="agent-name">Scripts2Video Director</h3>
          <p className="agent-description">
            Complete AI workflow from film scripts to final videos with characters, storyboards, and production
          </p>
          <button 
            className="agent-btn"
            onClick={() => setSelectedAgent('scripts2video')}
          >
            Launch Agent
          </button>
        </div>
      </div>
    </div>
  );
}
