document.addEventListener("DOMContentLoaded", async () => {
    const logo = document.getElementById("logo");

    if (logo) {
        logo.addEventListener("click", () => {
            window.location.href = "dashboard.html";
        });
    }

    const token = localStorage.getItem("token");

    if (!token) {
        window.location.href = "login.html";
        return;
    }

    await window.langlyUiText?.init?.();

    const foldersView = document.getElementById("folders-view");
    const modulesView = document.getElementById("modules-view");
    const wordsView = document.getElementById("words-view");

    const foldersContainer = document.getElementById("folders-grid");
    const modulesContainer = document.getElementById("modules-container");
    const wordsList = document.getElementById("words-list");

    if (!foldersContainer) return;

    const folderInput = document.getElementById("folder-name-input");
    const folderDescription = document.getElementById("folder-description");
    const folderEmoji = document.getElementById("folder-emoji");

    const moduleInput = document.getElementById("module-name-input");

    const wordInput = document.getElementById("word-input");
    const translationInput = document.getElementById("translation-input");

    const wordMessage = document.getElementById("word-message");
    const wordMessageText = document.getElementById("word-message-text");
    const wordMessageClose = document.getElementById("word-message-close");

    const createFolderBtn = document.getElementById("create-folder-btn");
    const createModuleBtn = document.getElementById("create-module-btn");
    const saveWordBtn = document.getElementById("save-word-btn");

    const backToFoldersBtn = document.getElementById("back-to-folders");
    const backToModulesBtn = document.getElementById("back-to-modules");

    const folderTitle = document.getElementById("folder-title");
    const moduleTitle = document.getElementById("module-title");
    const pageTitle = document.getElementById("words-page-title");
    const pageSubtitle = document.getElementById("words-page-subtitle");

    const folderModal = document.getElementById("folder-modal");
    const moduleModal = document.getElementById("module-modal");

    const closeFolderModal = document.getElementById("close-folder-modal");
    const closeModuleModal = document.getElementById("close-module-modal");

    const deleteModal = document.getElementById("delete-modal");
    const confirmDeleteBtn = document.getElementById("confirm-delete");
    const cancelDeleteBtn = document.getElementById("cancel-delete");
    const deleteText = document.getElementById("delete-text");

    const openFolderModal = document.getElementById("open-folder-modal");

    const searchInput = document.getElementById("search-input");

    let deleteCallback = null;

    let currentFolderId = null;
    let currentModuleId = null;

    let currentFolders = [];
    let currentModules = [];

    let sortValue = "new";
    let currentView = "folders";

    function buildWordsUrl({ folderId = "", moduleId = "" } = {}) {
        const url = new URL("my-words.html", window.location.href);

        if (folderId) {
            url.searchParams.set("folder", String(folderId));
        }

        if (folderId && moduleId) {
            url.searchParams.set("module", String(moduleId));
        }

        return url;
    }

    function syncWordsHistory({ view = "folders", folderId = "", moduleId = "" } = {}, mode = "push") {
        const state = {
            langlyWordsPage: true,
            view,
            folderId: folderId ? String(folderId) : "",
            moduleId: moduleId ? String(moduleId) : ""
        };
        const method = mode === "replace" ? "replaceState" : "pushState";
        window.history[method](state, "", buildWordsUrl({ folderId, moduleId }));
    }

    function t(key, params, fallback) {
        const value = window.langlyUiText?.t(key, params);
        return value && value !== key ? value : fallback || key;
    }

    function applyInterfaceText() {
        window.langlyUiText?.apply(document);

        if (backToFoldersBtn) backToFoldersBtn.textContent = `← ${t("words.back_to_folders", null, "Back to folders")}`;
        if (backToModulesBtn) backToModulesBtn.textContent = `← ${t("words.back_to_modules", null, "Back to modules")}`;

        const sortDropdown = document.getElementById("sort-dropdown");
        const labels = {
            new: t("common.newest_first", null, "Newest first"),
            old: t("common.oldest_first", null, "Oldest first"),
            az: t("common.az", null, "A to Z"),
            za: t("common.za", null, "Z to A")
        };
        sortDropdown?.querySelectorAll(".select-items div").forEach((item) => {
            if (labels[item.dataset.value]) {
                item.textContent = labels[item.dataset.value];
            }
        });
        const sortSelected = sortDropdown?.querySelector(".select-selected");
        const currentSort = sortDropdown?.querySelector(`.select-items div[data-value="${sortValue}"]`);
        if (sortSelected && currentSort) {
            sortSelected.textContent = currentSort.textContent;
        }
    }

    applyInterfaceText();

    function showToast(text) {
        const toast = document.getElementById("toast");
        const toastText = document.getElementById("toast-text");

        if (!toast || !toastText) return;

        toastText.textContent = text;

        toast.classList.remove("hidden");
        setTimeout(() => toast.classList.add("show"), 10);

        setTimeout(() => {
            toast.classList.remove("show");
            setTimeout(() => toast.classList.add("hidden"), 300);
        }, 2500);
    }

    async function checkModuleHasWords(moduleId){
        const token = localStorage.getItem("token");

        const user = await getUser();

        const res = await window.langlySession.request(
            `${BASE_URL}/words/?language_id=${user.active_language_id}`,
            { headers: { Authorization: `Bearer ${token}` } }
        );

        const words = await res.json();

        return words.some(w => w.module_id == moduleId);
    }

    function showWordMessage(text, type = "error") {
        if (!wordMessage || !wordMessageText) return;

        wordMessageText.textContent = text;
        wordMessage.classList.remove("hidden", "error", "success");
        wordMessage.classList.add(type);
    }

    function hideWordMessage() {
        if (!wordMessage || !wordMessageText) return;

        wordMessageText.textContent = "";
        wordMessage.classList.add("hidden");
        wordMessage.classList.remove("error", "success");
    }

    function saveWordsState() {
        sessionStorage.setItem("langlyWordsView", currentView || "folders");
        sessionStorage.setItem("langlyCurrentFolderId", currentFolderId ?? "");
        sessionStorage.setItem("langlyCurrentModuleId", currentModuleId ?? "");
        sessionStorage.setItem("langlyCurrentFolderTitle", folderTitle?.textContent || "");
        sessionStorage.setItem("langlyCurrentModuleTitle", moduleTitle?.textContent || "");
    }

    function clearModuleState() {
        sessionStorage.setItem("langlyCurrentModuleId", "");
        sessionStorage.setItem("langlyCurrentModuleTitle", "");
    }

    function clearAllWordsState() {
        sessionStorage.setItem("langlyWordsView", "folders");
        sessionStorage.setItem("langlyCurrentFolderId", "");
        sessionStorage.setItem("langlyCurrentModuleId", "");
        sessionStorage.setItem("langlyCurrentFolderTitle", "");
        sessionStorage.setItem("langlyCurrentModuleTitle", "");
    }

    function updatePageHeader(title, subtitle) {
        if (pageTitle) {
            pageTitle.textContent = title;
        }

        if (pageSubtitle) {
            pageSubtitle.textContent = subtitle;
        }
    }

    function showFoldersView() {
        currentView = "folders";
        foldersView.style.display = "block";
        modulesView.style.display = "none";
        wordsView.style.display = "none";
        currentFolderId = null;
        currentModuleId = null;
        updatePageHeader(t("words.folders_title", null, "My Folders"), t("words.folders_subtitle", null, "Organize and study your vocabulary"));
        updateTopButton();
        clearAllWordsState();
    }

    function showModulesView(folderId, folderName = "") {
        currentView = "modules";
        currentFolderId = folderId;
        currentModuleId = null;
        foldersView.style.display = "none";
        modulesView.style.display = "block";
        wordsView.style.display = "none";
        folderTitle.textContent = folderName;
        updatePageHeader(t("words.modules_title", null, "My Modules"), t("words.modules_subtitle", null, "Choose a module to add words, review cards, or start a quiz."));
        updateTopButton();
        clearModuleState();
        saveWordsState();
    }

    function showWordsView(module) {
        currentView = "words";
        currentModuleId = module.id;
        foldersView.style.display = "none";
        modulesView.style.display = "none";
        wordsView.style.display = "block";
        moduleTitle.textContent = module.name;
        updatePageHeader(t("words.words_title", null, "My Words"), t("words.words_subtitle", null, "Add and review words in this module."));
        hideWordMessage();
        saveWordsState();
    }

    function updateTopButton() {
        if (!openFolderModal) return;

        if (currentView === "modules" && currentFolderId) {
            openFolderModal.textContent = `+ ${t("words.create_module", null, "Create Module")}`;
            openFolderModal.onclick = () => {
                moduleModal.style.display = "flex";
            };
        } else {
            openFolderModal.textContent = `+ ${t("words.create_folder", null, "Create Folder")}`;
            openFolderModal.onclick = () => {
                folderModal.style.display = "flex";
            };
        }
    }

    function openDeleteModal(text, callback) {
        deleteText.textContent = text;
        deleteCallback = callback;
        deleteModal.style.display = "flex";
    }

    confirmDeleteBtn.onclick = async () => {
        try {
            if (deleteCallback) {
                await deleteCallback();
            }
        } catch (error) {
            console.error("Delete error:", error);
            showToast(t("words.delete_error", null, "Could not delete item"));
        } finally {
            deleteModal.style.display = "none";
            deleteCallback = null;
        }
    };

    cancelDeleteBtn.onclick = () => {
        deleteModal.style.display = "none";
        deleteCallback = null;
    };

    deleteModal.onclick = (e) => {
        if (e.target === deleteModal) {
            deleteModal.style.display = "none";
            deleteCallback = null;
        }
    };

    closeFolderModal.onclick = () => {
        folderModal.style.display = "none";
    };

    closeModuleModal.onclick = () => {
        moduleModal.style.display = "none";
    };

    folderModal.onclick = (e) => {
        if (e.target === folderModal) {
            folderModal.style.display = "none";
        }
    };

    moduleModal.onclick = (e) => {
        if (e.target === moduleModal) {
            moduleModal.style.display = "none";
        }
    };

    if (wordMessageClose) {
        wordMessageClose.onclick = () => {
            hideWordMessage();
        };
    }

    if (wordInput) {
        wordInput.addEventListener("input", () => {
            hideWordMessage();
        });
    }

    if (translationInput) {
        translationInput.addEventListener("input", () => {
            hideWordMessage();
        });
    }

    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
            folderModal.style.display = "none";
            moduleModal.style.display = "none";
            deleteModal.style.display = "none";
            deleteCallback = null;
            hideWordMessage();
        }
    });

    const dropdown = document.getElementById("sort-dropdown");
    if (dropdown) {
        const selected = dropdown.querySelector(".select-selected");
        const items = dropdown.querySelector(".select-items");

        selected.onclick = () => {
            items.classList.toggle("select-hide");
            selected.classList.toggle("active");
        };

        items.querySelectorAll("div").forEach(item => {
            item.onclick = () => {
                selected.textContent = item.textContent;
                sortValue = item.dataset.value;

                items.querySelectorAll("div").forEach(i => i.classList.remove("selected"));
                item.classList.add("selected");

                items.classList.add("select-hide");
                selected.classList.remove("active");

                if (currentView === "modules") {
                    renderModules();
                } else if (currentView === "folders") {
                    renderFolders();
                }
            };
        });
    }

    async function getUser() {
        if (window.langlyApi?.getCurrentUser) {
            return await window.langlyApi.getCurrentUser();
        }

        const res = await window.langlySession.request(BASE_URL + "/users/me", {
            headers: { Authorization: `Bearer ${token}` }
        });
        return await res.json();
    }

    function appendSpeechButton({ host, text, languageCode, label, className = "" }) {
        if (!host || !window.langlySpeech?.createButton) return;

        const button = window.langlySpeech.createButton({
            text,
            languageCode,
            label,
            className
        });

        host.appendChild(button);
    }

    function applyFilters(list) {
        const search = searchInput?.value.toLowerCase() || "";

        let filtered = list.filter(item =>
            item.name.toLowerCase().includes(search)
        );

        if (sortValue === "az") filtered.sort((a, b) => a.name.localeCompare(b.name));
        if (sortValue === "za") filtered.sort((a, b) => b.name.localeCompare(a.name));
        if (sortValue === "new") filtered.sort((a, b) => b.id - a.id);
        if (sortValue === "old") filtered.sort((a, b) => a.id - b.id);

        return filtered;
    }

    async function loadFolders(force = false) {
        if (currentView !== "folders" && !force) return;

        currentFolders = window.langlyApi?.getFolders
            ? await window.langlyApi.getFolders()
            : await window.langlySession.request(BASE_URL + "/folders/", {
                headers: { Authorization: `Bearer ${token}` }
            }).then((res) => res.json());

        if (currentView === "folders" || force) {
            renderFolders();
        }
    }

    function renderFolders() {
        if (currentView !== "folders") return;

        foldersContainer.innerHTML = "";

        const folders = applyFilters(currentFolders);

        folders.forEach(folder => {
            const card = document.createElement("div");
            card.className = "folder-card";

            card.innerHTML = `
                <button class="delete-btn" type="button">🗑</button>

                <div class="folder-body">
                    <div class="folder-emoji"></div>
                    <div class="folder-title"></div>
                    <div class="folder-divider"></div>
                    <div class="folder-description"></div>
                </div>
            `;

            card.querySelector(".folder-emoji").textContent = folder.emoji || "📁";
            card.querySelector(".folder-title").textContent = folder.name ?? "";
            card.querySelector(".folder-description").textContent = folder.description || "";

            card.querySelector(".delete-btn").onclick = (e) => {
                e.stopPropagation();

                const cardEl = e.target.closest(".folder-card");

                openDeleteModal(t("words.delete_folder", null, "Delete this folder?"), async () => {
                    cardEl.classList.add("delete-animation");

                    await new Promise(resolve => setTimeout(resolve, 300));

                    await window.langlySession.request(`${BASE_URL}/folders/${folder.id}`, {
                        method: "DELETE",
                        headers: { Authorization: `Bearer ${token}` }
                    });

                    window.langlyApi?.clearFoldersCache?.();
                    syncWordsHistory({ view: "folders" }, "push");
                    showFoldersView();
                    await loadFolders(true);
                });
            };

            card.onclick = () => {
                openFolder(folder, { historyMode: "push" });
            };

            foldersContainer.appendChild(card);
        });

        const createCard = document.createElement("div");
        createCard.className = "folder-create-card";

        createCard.innerHTML = `
            <div class="plus">+</div>
            <div>${t("words.create_folder_short", null, "Create folder")}</div>
        `;

        createCard.onclick = () => {
            folderModal.style.display = "flex";
        };

        foldersContainer.appendChild(createCard);
    }

    createFolderBtn.onclick = async () => {
        const name = folderInput.value.trim();
        const description = folderDescription.value.trim();
        const emoji = folderEmoji.value.trim();

        if (!name) return;

        await window.langlySession.request(`${BASE_URL}/folders/`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({ name, description, emoji })
        });

        window.langlyApi?.clearFoldersCache?.();
        folderModal.style.display = "none";
        folderInput.value = "";
        folderDescription.value = "";
        folderEmoji.value = "";

        if (currentView === "folders") {
            await loadFolders(true);
        }
    };

    createModuleBtn.onclick = async () => {
        const name = moduleInput.value.trim();

        if (!name || !currentFolderId) return;

        const params = new URLSearchParams({ name, folder_id: currentFolderId });
        await window.langlySession.request(`${BASE_URL}/modules/?${params}`, {
            method: "POST",
            headers: { Authorization: `Bearer ${token}` }
        });

        moduleModal.style.display = "none";
        moduleInput.value = "";

        if (currentFolderId) {
            showModulesView(currentFolderId, folderTitle.textContent);
            await loadModules(currentFolderId);
        }
    };

    async function loadModules(folderId) {
        if (!folderId) return;

        const res = await window.langlySession.request(`${BASE_URL}/modules/${folderId}`, {
            headers: { Authorization: `Bearer ${token}` }
        });

        currentModules = await res.json();

        if (currentView === "modules") {
            renderModules();
        }
    }

    function goToFlashcards(moduleId, moduleName) {
        sessionStorage.setItem("langlyCurrentFolderId", currentFolderId ?? "");
        sessionStorage.setItem("langlyCurrentModuleId", moduleId ?? "");
        sessionStorage.setItem("langlyCurrentFolderTitle", folderTitle?.textContent || "");
        sessionStorage.setItem("langlyCurrentModuleTitle", moduleName || "");

        document.body?.classList.add("page-transitioning");
        window.setTimeout(() => {
            window.location.href = `flashcards.html?module=${moduleId}&name=${encodeURIComponent(moduleName)}`;
        }, 120);
    }

    function goToQuiz(moduleId, moduleName) {
        sessionStorage.setItem("langlyCurrentFolderId", currentFolderId ?? "");
        sessionStorage.setItem("langlyCurrentModuleId", moduleId ?? "");
        sessionStorage.setItem("langlyCurrentFolderTitle", folderTitle?.textContent || "");
        sessionStorage.setItem("langlyCurrentModuleTitle", moduleName || "");
        document.body?.classList.add("page-transitioning");
        window.setTimeout(() => {
            window.location.href = `quiz.html?module=${moduleId}&name=${encodeURIComponent(moduleName || "")}`;
        }, 120);
    }

    function goToLesson(moduleId, moduleName) {
        sessionStorage.setItem("langlyCurrentFolderId", currentFolderId ?? "");
        sessionStorage.setItem("langlyCurrentModuleId", moduleId ?? "");
        sessionStorage.setItem("langlyCurrentFolderTitle", folderTitle?.textContent || "");
        sessionStorage.setItem("langlyCurrentModuleTitle", moduleName || "");
        document.body?.classList.add("page-transitioning");
        window.setTimeout(() => {
            window.location.href = `lesson.html?module=${moduleId}&name=${encodeURIComponent(moduleName || "")}`;
        }, 120);
    }

    function renderModules() {
    if (currentView !== "modules") return;

    modulesContainer.innerHTML = "";

    const modules = applyFilters(currentModules);

    modules.forEach(module => {
        const card = document.createElement("div");
        card.className = "module-card";

        card.innerHTML = `
            <button class="delete-btn" type="button" aria-label="Delete module">🗑</button>

            <div class="module-body">
                <div class="module-name"></div>
                <div class="module-divider"></div>
            </div>

            <div class="module-actions">
                <button class="study-btn lesson-btn" type="button">
                    <span class="study-emoji">&#127891;</span>
                    <span>${t("words.lesson", null, "Lesson")}</span>
                </button>

                <button class="study-btn cards-btn" type="button">
                    <span class="study-emoji">🧠</span>
                    <span>${t("words.cards", null, "Cards")}</span>
                </button>

                <button class="study-btn quiz-btn" type="button">
                    <span class="study-emoji">✨</span>
                    <span>${t("words.quiz", null, "Quiz")}</span>
                </button>
            </div>
        `;

        const name = card.querySelector(".module-name");
        name.textContent = module.name ?? "";
        name.title = name.textContent;

        const deleteBtn = card.querySelector(".delete-btn");
        const lessonBtn = card.querySelector(".lesson-btn");
        const cardsBtn = card.querySelector(".cards-btn");
        const quizBtn = card.querySelector(".quiz-btn");

       deleteBtn.onclick = (e) => {
        e.stopPropagation();

        const cardEl = e.target.closest(".module-card");

        openDeleteModal(t("words.delete_module", null, "Delete this module?"), async () => {
            const res = await window.langlySession.request(`${BASE_URL}/modules/${module.id}`, {
                method: "DELETE",
                headers: { Authorization: `Bearer ${token}` }
            });

            if (!res.ok) {
                showToast(t("words.delete_module_error", null, "Could not delete module"));
                return;
            }

            cardEl.classList.add("delete-animation");

            await new Promise(resolve => setTimeout(resolve, 300));

            if (currentFolderId) {
                showModulesView(currentFolderId, folderTitle.textContent);
                await loadModules(currentFolderId);
            }
        });
    };

        lessonBtn.onclick = async (e) => {
            e.stopPropagation();

            const hasWords = await checkModuleHasWords(module.id);

            if (!hasWords) {
                showToast(t("words.add_words_lesson", null, "Add words before starting lesson"));
                return;
            }

            goToLesson(module.id, module.name);
        };

        cardsBtn.onclick = async (e) => {
            e.stopPropagation();

            const hasWords = await checkModuleHasWords(module.id);

            if (!hasWords) {
                showToast(t("words.no_words_module", null, "This module has no words yet"));
                return;
            }

            goToFlashcards(module.id, module.name);
        };

        quizBtn.onclick = async (e) => {
            e.stopPropagation();

            const hasWords = await checkModuleHasWords(module.id);

            if (!hasWords) {
                showToast(t("words.add_words_quiz", null, "Add words before starting quiz"));
                return;
            }

            goToQuiz(module.id, module.name);
        };

        card.onclick = () => openModule(module, { historyMode: "push" });

        modulesContainer.appendChild(card);
    });

    const createCard = document.createElement("div");
    createCard.className = "folder-create-card";

    createCard.innerHTML = `
        <div class="plus">+</div>
        <div>${t("words.create_module_short", null, "Create module")}</div>
    `;

    createCard.onclick = () => {
        moduleModal.style.display = "flex";
    };

    modulesContainer.appendChild(createCard);
}

    async function openFolder(folder, { historyMode = null } = {}) {
        if (historyMode) {
            syncWordsHistory({ view: "modules", folderId: folder.id }, historyMode);
        }

        showModulesView(folder.id, folder.name);
        saveWordsState();
        await loadModules(folder.id);
    }

    window.openFolderFromSidebar = async (folderOrId) => {
        const folderId = typeof folderOrId === "object" ? folderOrId?.id : folderOrId;
        const knownFolder = currentFolders.find(candidate => String(candidate.id) === String(folderId));
        const folder = knownFolder || (typeof folderOrId === "object" ? folderOrId : null);

        if (!folder) {
            await loadFolders(true);
        }

        const resolvedFolder = folder || currentFolders.find(candidate => String(candidate.id) === String(folderId));

        if (!resolvedFolder) {
            return;
        }

        await openFolder(resolvedFolder, { historyMode: "push" });
    };

    async function consumePendingSidebarFolder() {
        const pendingFolder = window.langlyPendingSidebarFolder;
        if (!pendingFolder) return false;

        window.langlyPendingSidebarFolder = null;
        await window.openFolderFromSidebar(pendingFolder);
        return true;
    }

    async function openModule(module, { historyMode = null } = {}) {
        if (historyMode && currentFolderId) {
            syncWordsHistory({ view: "words", folderId: currentFolderId, moduleId: module.id }, historyMode);
        }

        showWordsView(module);
        saveWordsState();
        await loadWords();
    }

    async function restoreRouteFromUrl({ historyMode = null } = {}) {
        const params = new URLSearchParams(window.location.search);
        const folderId = params.get("folder");
        const moduleId = params.get("module");

        if (!folderId) {
            if (historyMode) {
                syncWordsHistory({ view: "folders" }, historyMode);
            }
            showFoldersView();
            await loadFolders(true);
            return;
        }

        let folder = currentFolders.find(f => String(f.id) === String(folderId));

        if (!folder) {
            await loadFolders(true);
            folder = currentFolders.find(f => String(f.id) === String(folderId));
        }

        if (!folder) {
            syncWordsHistory({ view: "folders" }, historyMode || "replace");
            showFoldersView();
            await loadFolders(true);
            return;
        }

        await openFolder(folder, {
            historyMode: moduleId ? null : historyMode
        });

        if (!moduleId) {
            return;
        }

        const module = currentModules.find(m => String(m.id) === String(moduleId));

        if (!module) {
            syncWordsHistory({ view: "modules", folderId: folder.id }, historyMode || "replace");
            return;
        }

        await openModule(module, { historyMode });
    }

    async function loadWords() {
        const user = await getUser();
        const activeLanguageCode = user?.active_language_code || "";
        const nativeLanguageCode = user?.native_language_code || "";

        const res = await window.langlySession.request(
            `${BASE_URL}/words/?language_id=${user.active_language_id}`,
            { headers: { Authorization: `Bearer ${token}` } }
        );

        const words = await res.json();
        const filtered = words.filter(w => w.module_id === currentModuleId);

        wordsList.innerHTML = "";

        filtered.forEach(word => {
            const item = document.createElement("div");
            item.className = "word-item";

            item.innerHTML = `
                <div class="word-left">
                    <div class="word-line word-line--study">
                        <div class="word-main"></div>
                    </div>
                </div>

                <div class="word-right">
                    <div class="word-line word-line--translation">
                        <div class="word-translation"></div>
                    </div>
                    <button class="master-word-btn ${word.is_mastered ? "active" : ""}" type="button">
                        ${word.is_mastered ? `✓ ${t("words.mastered", null, "Mastered")}` : t("words.mark_mastered", null, "Mark mastered")}
                    </button>
                    <button class="delete-word-btn" type="button">🗑</button>
                </div>
            `;

            item.querySelector(".word-main").textContent = word.word ?? "";
            item.querySelector(".word-translation").textContent = word.translation ?? "";

            const deleteBtn = item.querySelector(".delete-word-btn");
            const masterBtn = item.querySelector(".master-word-btn");
            const studyLine = item.querySelector(".word-line--study");
            const translationLine = item.querySelector(".word-line--translation");

            appendSpeechButton({
                host: studyLine,
                text: word.word,
                languageCode: activeLanguageCode,
                label: `Play pronunciation for ${word.word}`,
                className: "speak-btn--study"
            });

            appendSpeechButton({
                host: translationLine,
                text: word.translation,
                languageCode: nativeLanguageCode,
                label: `Play pronunciation for ${word.translation}`,
                className: "speak-btn--translation"
            });

            masterBtn.onclick = async (e) => {
                e.stopPropagation();

                try {
                    const newValue = !word.is_mastered;

                    const res = await window.langlySession.request(`${BASE_URL}/words/${word.id}/mastered`, {
                        method: "PATCH",
                        headers: {
                            "Content-Type": "application/json",
                            Authorization: `Bearer ${token}`
                        },
                        body: JSON.stringify({
                            is_mastered: newValue
                        })
                    });

                    if (!res.ok) {
                        showToast(t("words.mastered_error", null, "Could not update mastered status"));
                        return;
                    }

                    await loadWords();
                } catch (error) {
                    console.error(error);
                    showToast(t("words.update_server_error", null, "Server error while updating word"));
                }
            };

            deleteBtn.onclick = async () => {
                openDeleteModal(t("words.delete_word", { word: word.word }, `Delete word "${word.word}"?`), async () => {
                    const res = await window.langlySession.request(`${BASE_URL}/words/${word.id}`, {
                        method: "DELETE",
                        headers: {
                            Authorization: `Bearer ${token}`
                        }
                    });

                    if (!res.ok) {
                        showToast(t("words.delete_word_error", null, "Could not delete word"));
                        return;
                    }

                    await loadWords();
                    hideWordMessage();
                });
            };

            wordsList.appendChild(item);
        });
    }

    saveWordBtn.onclick = async () => {
        if (saveWordBtn.disabled) return;
        const word = wordInput.value.trim();
        const translation = translationInput.value.trim();

        hideWordMessage();

        if (!word || !translation) {
            showWordMessage(t("words.fill_word_fields", null, "Please fill in both fields."), "error");
            return;
        }

        if (!currentModuleId) {
            showWordMessage(t("words.open_module_first", null, "Please open a module first."), "error");
            return;
        }

        saveWordsState();
        saveWordBtn.disabled = true;
        const targetModuleId = currentModuleId;

        try {
            const user = await getUser();

            const result = await window.langlyVocabulary.createWord({
                language_id: user.active_language_id,
                module_id: targetModuleId,
                word,
                translation,
                example: null
            }, token);
            if (result.cancelled) return;
            const { response: res, data } = result;

            if (!res.ok) {
                const errorText = window.langlyVocabulary.errorMessage(data, t("words.add_word_error", null, "Something went wrong while adding the word."));
                showWordMessage(errorText, "error");
                return;
            }

            wordInput.value = "";
            translationInput.value = "";

            hideWordMessage();
            await loadWords();
        } catch (error) {
            showWordMessage(t("notes.server_error", null, "Server connection error. Please try again."), "error");
            console.error(error);
        } finally {
            saveWordBtn.disabled = false;
        }
    };

    backToFoldersBtn.onclick = async () => {
        syncWordsHistory({ view: "folders" }, "push");
        showFoldersView();
        await loadFolders(true);
    };

    backToModulesBtn.onclick = async () => {
        if (currentFolderId) {
            syncWordsHistory({ view: "modules", folderId: currentFolderId }, "push");
            showModulesView(currentFolderId, folderTitle.textContent);
            await loadModules(currentFolderId);
        }
    };

    if (searchInput) {
        searchInput.addEventListener("input", () => {
            if (currentView === "modules") renderModules();
            else if (currentView === "folders") renderFolders();
        });
    }

    window.addEventListener("popstate", async () => {
        await restoreRouteFromUrl();
    });

    (async () => {
        try {
            await loadFolders(true);

            if (await consumePendingSidebarFolder()) {
                return;
            }

            await restoreRouteFromUrl({ historyMode: "replace" });
        } finally {
            window.langlyPageState?.markReady("wordsReady");
        }
    })();
});
