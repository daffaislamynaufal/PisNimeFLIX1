document.addEventListener('DOMContentLoaded', () => {
  // Sections
  const loginSection = document.getElementById('login-section');
  const configSection = document.getElementById('config-section');

  // Forms
  const loginForm = document.getElementById('login-form');
  const configForm = document.getElementById('admin-config-form');

  // Inputs
  const usernameInput = document.getElementById('username-input');
  const passwordInput = document.getElementById('password-input');
  const tokenInput = document.getElementById('admin-token-input');
  const keyInput = document.getElementById('admin-key-input');

  // Messages & Buttons
  const loginErrorMsg = document.getElementById('login-error-msg');
  const adminStatusMsg = document.getElementById('admin-status-msg');
  const logoutBtn = document.getElementById('logout-btn');

  // Check login state and load configuration
  async function checkAuthAndLoadConfig() {
    try {
      const response = await fetch('/api/config');
      
      if (response.status === 401) {
        // User is not logged in: show login form, hide config
        loginSection.classList.remove('hidden');
        configSection.classList.add('hidden');
      } else {
        const data = await response.json();
        if (data.success) {
          tokenInput.value = data.token || '';
          keyInput.value = data.finalKey || '';
          // User is logged in: show config, hide login
          configSection.classList.remove('hidden');
          loginSection.classList.add('hidden');
        } else {
          showStatus(adminStatusMsg, 'Failed to read server configuration.', 'danger');
        }
      }
    } catch (err) {
      showStatus(adminStatusMsg, 'Network error connecting to API.', 'danger');
    }
  }

  // Display status messages securely (avoiding innerHTML)
  function showStatus(targetEl, text, type) {
    targetEl.replaceChildren();
    targetEl.classList.remove('hidden');
    
    const p = document.createElement('p');
    p.textContent = text;
    targetEl.appendChild(p);

    if (type === 'success') {
      targetEl.style.background = 'rgba(16, 185, 129, 0.1)';
      targetEl.style.border = '1px solid rgba(16, 185, 129, 0.2)';
      targetEl.style.color = 'var(--success)';
    } else {
      targetEl.style.background = 'rgba(244, 63, 94, 0.1)';
      targetEl.style.border = '1px solid rgba(244, 63, 94, 0.2)';
      targetEl.style.color = 'var(--danger)';
    }

    // Auto-hide status message after 4 seconds
    setTimeout(() => {
      targetEl.classList.add('hidden');
    }, 4000);
  }

  // Handle Login submission
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = usernameInput.value.trim();
    const password = passwordInput.value.trim();

    if (!username || !password) {
      showStatus(loginErrorMsg, 'Username and password are required.', 'danger');
      return;
    }

    try {
      const response = await fetch('/api/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ username, password })
      });

      const data = await response.json();
      if (response.ok && data.success) {
        usernameInput.value = '';
        passwordInput.value = '';
        loginErrorMsg.classList.add('hidden');
        // Reload page to refresh credentials configuration view
        await checkAuthAndLoadConfig();
      } else {
        showStatus(loginErrorMsg, data.error || 'Invalid credentials.', 'danger');
      }
    } catch (err) {
      showStatus(loginErrorMsg, 'Network error during login.', 'danger');
    }
  });

  // Handle Logout action
  logoutBtn.addEventListener('click', async () => {
    try {
      const response = await fetch('/api/logout', { method: 'POST' });
      const data = await response.json();
      if (data.success) {
        // Reset inputs and display login screen
        tokenInput.value = '';
        keyInput.value = '';
        await checkAuthAndLoadConfig();
      } else {
        showStatus(adminStatusMsg, 'Failed to log out.', 'danger');
      }
    } catch (err) {
      showStatus(adminStatusMsg, 'Network error during logout.', 'danger');
    }
  });

  // Save new configuration to server database
  configForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const token = tokenInput.value.trim();
    const finalKey = keyInput.value.trim();

    if (!token || !finalKey) {
      showStatus(adminStatusMsg, 'Both fields are required.', 'danger');
      return;
    }

    try {
      const response = await fetch('/api/config', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ token, finalKey })
      });

      const data = await response.json();
      if (response.ok && data.success) {
        showStatus(adminStatusMsg, 'Configuration saved successfully!', 'success');
      } else {
        showStatus(adminStatusMsg, data.error || 'Failed to save configuration.', 'danger');
      }
    } catch (err) {
      showStatus(adminStatusMsg, 'Network error saving configuration.', 'danger');
    }
  });

  checkAuthAndLoadConfig();
});
