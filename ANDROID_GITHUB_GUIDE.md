# Збірка Android додатку «КупиХліба» через GitHub

Проєкт налаштовано як стандартний нативний **Capacitor Android** додаток (`ua.kupykhliba.app`) із автоматичною збіркою через **GitHub Actions**.

## Що збирається автоматично
Після запуску workflow у GitHub Actions створюються два підписаних релізних файли:
1. **`kupykhliba-google-play-aab`** (`app-release.aab`) — формат Android App Bundle для завантаження в **Google Play Console**.
2. **`kupykhliba-samsung-galaxy-apk`** (`app-release.apk`) — підписаний APK для **Samsung Galaxy Store** та прямого встановлення на телефон.

---

## Як зібрати додаток у GitHub

### Крок 1: Завантажте код у GitHub
Натисніть кнопку інтеграції з GitHub у Google AI Studio (Save / Push to GitHub), щоб створити або оновити репозиторій.

### Крок 2: Запустіть збірку
1. Відкрийте ваш репозиторій на **GitHub**.
2. Перейдіть у вкладку **Actions**.
3. Оберіть workflow **Build Android Release (Google Play & Galaxy Store)**.
4. Натисніть **Run workflow** (або збірка запуститься автоматично при push у `main`).
5. Після завершення завантажте готові артефакти внизу сторінки запуску (`kupykhliba-google-play-aab` та `kupykhliba-samsung-galaxy-apk`).

---

## Цифровий ключ підпису (Keystore) через GitHub Secrets

Якщо ви **вперше** запускаєте збірку без налаштованих секретів:
- Workflow автоматично згенерує 2048-бітний цифровий ключ (`kupykhliba-release.jks`), підпише ним обидва файли (`.aab` та `.apk`) і збереже ключ в артефакті **`kupykhliba-signing-keystore-SAVE-SAFELY`**.
- **Обов’язково завантажте та збережіть цей ключ** (або створіть власний через `keytool`), оскільки Google Play та Samsung Galaxy Store вимагають той самий ключ для всіх наступних оновлень.

Щоб усі наступні збірки підписувалися вашим постійним ключем, додайте 4 секрети в **GitHub → Settings → Secrets and variables → Actions → New repository secret**:

| Назва секрету | Значення |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | Вміст `.jks` / `.keystore` файлу в Base64 (`base64 -w 0 kupykhliba-release.jks`) |
| `ANDROID_KEYSTORE_PASSWORD` | Пароль до сховища ключів |
| `ANDROID_KEY_ALIAS` | Псевдонім ключа (наприклад, `kupykhliba`) |
| `ANDROID_KEY_PASSWORD` | Пароль до ключа |

---

## Як створити власний ключ локально (альтернатива)
```bash
keytool -genkey -v -keystore kupykhliba-release.jks -storetype PKCS12 \
  -keyalg RSA -keysize 2048 -validity 10000 -alias kupykhliba
base64 -w 0 kupykhliba-release.jks
```
