const questionInput = document.getElementById('question');
const askBtn = document.getElementById('askBtn');
const spinner = document.getElementById('spinner');
const categorySelect = document.getElementById('category');
const chatHistory = document.getElementById('chatHistory');

// Auto-resize textarea
questionInput.addEventListener('input', function () {
  this.style.height = 'auto';
  this.style.height = (this.scrollHeight) + 'px';
  if (this.value === '') this.style.height = 'auto';
});

// Append message function
function addMessage(text, sender) {
  const msgDiv = document.createElement('div');
  msgDiv.classList.add('message', sender === 'user' ? 'user-message' : 'ai-message');
  msgDiv.classList.add('fade-in');

  const contentDiv = document.createElement('div');
  contentDiv.classList.add('message-content');

  if (sender === 'ai') {
    // Check for code blocks and format them slightly if needed, or leave to CSS
    // Using innerHTML allows for basic formatting if AI sends it, 
    // but we primarily rely on MathJax for math.
    // Pollinations sends raw text usually.
    contentDiv.textContent = text;
  } else {
    contentDiv.textContent = text;
  }

  msgDiv.appendChild(contentDiv);
  chatHistory.appendChild(msgDiv);

  // Scroll to bottom
  scrollToBottom();

  // Render Math
  if (window.MathJax && sender === 'ai') {
    MathJax.typesetPromise([contentDiv]).catch((err) => console.log(err));
  }
}

function scrollToBottom() {
  window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
}

function showTypingIndicator() {
  const msgDiv = document.createElement('div');
  msgDiv.id = 'typingIndicator';
  msgDiv.classList.add('message', 'ai-message', 'fade-in');

  const contentDiv = document.createElement('div');
  contentDiv.classList.add('message-content', 'typing');
  contentDiv.innerHTML = '<span>.</span><span>.</span><span>.</span>';

  msgDiv.appendChild(contentDiv);
  chatHistory.appendChild(msgDiv);
  scrollToBottom();
}

function removeTypingIndicator() {
  const indicator = document.getElementById('typingIndicator');
  if (indicator) indicator.remove();
}

async function askAI() {
  const question = questionInput.value.trim();
  const category = categorySelect.value;
  if (!question) return;

  // UI Updates
  addMessage(question, 'user');
  questionInput.value = '';
  questionInput.style.height = 'auto';
  askBtn.disabled = true;

  showTypingIndicator();

  try {
    const resp = await fetch('/api/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, category })
    });

    if (!resp.ok) {
      throw new Error(`Server error: ${resp.status}`);
    }

    const data = await resp.json();
    const answer = data.answer || "No answer received.";

    removeTypingIndicator();
    addMessage(answer, 'ai');

  } catch (err) {
    console.error(err);
    removeTypingIndicator();
    addMessage("Error: " + err.message, 'ai');
  } finally {
    askBtn.disabled = false;
    questionInput.focus();
  }
}

askBtn.addEventListener('click', askAI);
questionInput.addEventListener('keypress', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    askAI();
  }
});

// Logout Logic
const logoutBtn = document.getElementById('logoutBtn');
if (logoutBtn) {
  logoutBtn.addEventListener('click', async () => {
    try {
      await fetch('/auth/logout', { method: 'POST' });
      window.location.reload();
    } catch (e) {
      console.error('Logout failed', e);
    }
  });
}

// Menu Logic
const menuBtn = document.getElementById('menuBtn');
const dropdownMenu = document.getElementById('dropdownMenu');

if (menuBtn && dropdownMenu) {
  menuBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    dropdownMenu.classList.toggle('show');
  });

  document.addEventListener('click', () => {
    dropdownMenu.classList.remove('show');
  });

  dropdownMenu.addEventListener('click', (e) => {
    e.stopPropagation();
  });
}
