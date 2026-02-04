import { useState, useEffect } from 'react';

const TypewriterText = ({ text, speed = 30, className = '', ...props }) => {
  const [displayText, setDisplayText] = useState('');
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    if (currentIndex < text.length) {
      const timeout = setTimeout(() => {
        setDisplayText(prev => prev + text[currentIndex]);
        setCurrentIndex(prev => prev + 1);
      }, speed);

      return () => clearTimeout(timeout);
    }
  }, [currentIndex, text, speed]);

  return (
    <span className={className} {...props}>
      {displayText}
      {currentIndex < text.length && <span className="cursor-blink" />}
    </span>
  );
};

export default TypewriterText;