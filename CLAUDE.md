# ChatGPT Filter Extension v5.1

## Project Overview
Chrome extension that provides content filtering for ChatGPT (chat.openai.com and chatgpt.com).

## Project Structure
- `manifest.json` - Chrome extension manifest (v3)
- `content.js` - Main content script for filtering logic
- `styles.css` - Styling for filter UI
- `icon*.png` - Extension icons (16x16, 48x48, 128x128)

## Development Commands
```bash
# No build process - direct Chrome extension files
# Load unpacked extension in Chrome from this directory
```

## Testing
```bash
# Manual testing in Chrome
# 1. Open chrome://extensions/
# 2. Enable Developer mode
# 3. Load unpacked extension from this directory
# 4. Test on https://chatgpt.com or https://chat.openai.com
```

## Notes
- Extension uses Manifest V3
- Runs on document_end
- No background scripts or service workers
- Hebrew UI elements ("פילטר פשוט לצ'אט")

Claude Rules File

         * 1. First think through the problem, read the codebase for relevant files, and write a plan to tasks/todo.md.
         * 2. The plan should have a list of todo items that you can check off as you complete them
         * 3. Before you begin working, check in with me and I will verify the plan.
         * 4. Then, begin working on the todo items, marking them as complete as you go.
         * 5. Please every step of the way just give me a high level explanation of what changes you made
         * 6. Make every task and code change you do as simple as possible. We want to avoid making any massive or complex changes. Every change should impact as little code as possible. Everything is about simplicity.