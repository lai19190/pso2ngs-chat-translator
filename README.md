# Phantasy Star Online 2: New Genesis Chat Translator

[中文](./README-ZH.md) | [日本語](./README-JA.md)

A multi-language chat translator for the Japanese MMORPG **Phantasy Star Online 2: New Genesis (PSO2NGS)**.

## User Interface

![User Interface](/docs/images/user_interface.png)
![Settings](/docs/images/settings.png)

## Features

- **Real-time Translation**: Translate chat messages to and from multiple languages.
- **Symbol Art Rendering**: Display cached PSO2 symbol art in chat.
- **Translator Options**:
  - Google Translate
  - DeepL
  - OpenAI
  - Gemini AI
  - Grok
  - OpenAI-compatible API (e.g. Ollama or a compatible hosted endpoint)
- **Transliteration Support**: Convert Japanese text to Romaji (Furigana, Okurigana)

## Installation

1. Download the latest release from the [Releases](https://github.com/lai19190/pso2ngs-chat-translator/releases) page.
2. Extract the downloaded ZIP file.
3. Run the `pso2ngs-chat-translator.exe` file.

## Usage

1. Launch the application.
2. Configure your settings in the Settings tab:
   - Select your preferred translator (e.g., OpenAI)
   - Set model & API key if applicable
     - OpenAI: [Model](https://platform.openai.com/docs/models), [API Key](https://platform.openai.com/api-keys)
     - Gemini: [Model](https://ai.google.dev/gemini-api/docs/models), [API Key](https://ai.google.dev/gemini-api/docs/api-key)
     - Grok: [Model](https://docs.x.ai/docs/models), [API Key](https://console.x.ai/)
     - DeepL: [API Key](https://www.deepl.com/pro-api)
   - Set source and destination languages.
   - Enable transliteration if needed.
3. View translated messages in the Chat Window.
4. Type the text you want to translate into the input box, it will get translated and store in clipboard

## License

This project is licensed under the [GNU General Public License v3.0](./LICENSE).

## Acknowledgments

- This project is inspired by [Chat-Translation-Tool](https://github.com/BigCuteDonut/Chat-Translation-Tool/)
- Symbol art textures and symbol ID mappings are derived from [OpenSAE](https://github.com/kodemum/OpenSAE) (`Copyright (c) 2024 kodemum`, GPL-3.0). See [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md) for details.
