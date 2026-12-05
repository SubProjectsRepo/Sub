/* SubUI JS - Scene Manager */

let currentPage = 0;
let previousPage = 0;

document.addEventListener("DOMContentLoaded", () => {
    const hashSlug = window.location.hash.replace("#/", "");
    let page = "page1"; // DEFAULT PAGE
    // Pokud v URL něco bylo, zkusíme najít stránku s tímto data-url
    if (hashSlug) {
        const matchedPage = document.querySelector(`.hrefPage[data-url="${hashSlug}"]`);
        // Pokud jsme takovou stránku našli, vezmeme její ID (např. "page2")
        if (matchedPage) {
            page = matchedPage.id;
        }
    }

    requestAnimationFrame(() => {
        window.dispatchEvent(new Event("resize"));
    });

    showPage(page);
    topbarLayout();
});

window.addEventListener("popstate", () => {
    const hashSlug = window.location.hash.replace("#/", "");
    let page = "page1";

    if (hashSlug) {
        const matchedPage = document.querySelector(`.hrefPage[data-url="${hashSlug}"]`);
        if (matchedPage) {
            page = matchedPage.id;
        }
    }

    showPage(page);
});

window.addEventListener("resize", topbarLayout);

// Main function to switch pages
function showPage(targetId) {
    const activePage = document.getElementById(targetId);
    if (!activePage) return;

    // Switch active class on pages
    const pages = document.querySelectorAll(".hrefPage");
    pages.forEach(page => page.classList.remove("active"));
    activePage.classList.add("active");

    // Track pages
    previousPage = currentPage;
    currentPage = targetId;

    // Handle bottombar visibility
    const bottombar = document.querySelector(".bottombar");
    if (bottombar) {
        if (activePage.dataset.bottombar === "none") {
            bottombar.style.display = "none";
        } else {
            bottombar.style.display = "flex";
        }
    }

    // Handle topbar visibility
    const topbar = document.querySelector(".topbar");
    if (topbar) {
        if (activePage.dataset.topbar === "none") {
            topbar.style.display = "none";
        } else {
            topbar.style.display = "flex";
        }
    }

    // Update topbar title dynamic text from data-topbar attribute
    const titleText = activePage.dataset.topbar;
    const topbarTitle = document.querySelector(".topbar h1");
    if (topbarTitle && titleText && titleText !== "none" && titleText !== "show") {
        topbarTitle.innerText = titleText;
    }

    const urlSlug = activePage.dataset.url; // Načte hodnotu z data-url

    // Pokud data-url existuje a není nastaveno na "none"
    if (urlSlug && urlSlug !== "none") {
        // Vytvoříme novou cestu (např. /menu nebo /settings)
        const newUrl = window.location.origin + window.location.pathname + "#/" + urlSlug;
        
        // pushState změní URL v prohlížeči bez reloadu stránky
        // Používáme hash (#/), protože to funguje skvěle na GitHub Pages i lokálně na PC
        window.history.pushState({ pageId: targetId }, "", newUrl);
    } else {
        const newUrl = window.location.origin + window.location.pathname + "#/";
        window.history.pushState({ pageId: targetId }, "", newUrl);
    }

    const bottombarButtons = document.querySelectorAll(".bottombar button");
    
    bottombarButtons.forEach(button => {
        const onClickText = button.getAttribute("onclick") || "";
        
        // Kontrola, jestli onclick obsahuje ID stránky v uvozovkách
        if (onClickText.includes(`'${targetId}'`) || onClickText.includes(`"${targetId}"`)) {
            button.classList.add("active");
        } else {
            button.classList.remove("active");
        }
    });
}

// .backButton function
const backButtons = document.querySelectorAll(".backButton");
backButtons.forEach((button) => {
    button.addEventListener("click", () => {
        showPage(previousPage);
    });
});

function topbarLayout() {
    const topbarMain = document.querySelector(".topbarMain");
    const h1 = document.querySelector(".topbarMain h1");
    
    const sides = document.querySelectorAll(".topbarMain .topbarSide");
    
    if (!topbarMain || !h1 || sides.length < 2) return;
    if (window.innerWidth >= 768) {
        sides[0].after(sides[1]);
        topbarMain.appendChild(h1);
    } else {
        topbarMain.insertBefore(h1, sides[1]);
    }
}

// checkbox and switch
document.querySelectorAll(".checkbox").forEach((checkbox) => {
    if (!checkbox.querySelector(".checkboxBox")) {
        const icon = document.createElement("div");
        icon.className = "checkboxBox";
        checkbox.prepend(icon);
    }

    checkbox.onclick = () => {
        checkbox.classList.toggle("checked");
    };
});

document.querySelectorAll(".switch").forEach(sw => {
    if (!sw.querySelector(".switchTrack")) {
        const track = document.createElement("div");
        track.className = "switchTrack";
        sw.prepend(track);
    }

    sw.addEventListener("click", () => {
        SubSwitch(sw.id, !SubSwitch(sw.id));
    });
});

function SubToggle(id, value) {
    const el = document.getElementById(id);
    if (!el) return null;
    // GET
    if (value === undefined) {
        return el.classList.contains("checked");
    }
    // TOGGLE
    if (value === "toggle") {
        el.classList.toggle("checked");
        return;
    }
    // SET
    el.classList.toggle("checked", value);
}

const SubCheckbox = SubToggle;
const SubSwitch = SubToggle;

// radio button
document.querySelectorAll(".radio").forEach(group => {
    group.querySelectorAll(":scope > div").forEach(item => {
        if (!item.querySelector(".radioIcon")) {
            const icon = document.createElement("div");
            icon.className = "radioIcon";
            item.prepend(icon);
        }
        item.addEventListener("click", () => {
            SubRadio(group.id, item.dataset.value);
        });
    });
});

function SubRadio(groupId, value) {
    const group = document.getElementById(groupId);
    if (!group) return null;

    const items = group.querySelectorAll(":scope > div");

    // GET
    if (value === undefined) {
        const checked = group.querySelector(".checked");
        return checked ? checked.dataset.value : null;
    }

    // SET
    items.forEach(item => {
        item.classList.toggle(
            "checked",
            item.dataset.value === value
        );
    });
}

// dropdown
function SubDropdown(id, value) {
    const dropdown = document.getElementById(id);
    if (!dropdown) return null;

    // GET
    if (value === undefined) {
        return dropdown.dataset.value ?? null;
    }

    // OPEN
    if (value === true || value === "open") {
        dropdown.classList.add("open");
        const icon = dropdown.querySelector(".dropdownArrow");
        if (icon) {
            icon.dataset.icon = "chevron-up";
            updateSubIcons(dropdown);
        }
        return;
    }

    // CLOSE
    if (value === false || value === "close") {
        dropdown.classList.remove("open");
        const icon = dropdown.querySelector(".dropdownArrow");
        if (icon) {
            icon.dataset.icon = "chevron-down";
            updateSubIcons(dropdown);
        }
        return;
    }

    // SET VALUE
    if (typeof value === "string") {
        const option = dropdown.querySelector(`[data-value="${value}"]`);
        if (!option) return;

        dropdown.dataset.value = value;

        const label = dropdown.querySelector(".dropdownValue");
        if (label) {
            label.innerText = option.innerText;
        }
    }
}

document.querySelectorAll(".dropdown").forEach(dropdown => {
    const options = [...dropdown.children];

    const button = document.createElement("div");
    button.className = "dropdownValue";

    button.innerHTML = `
        <span class="dropdownText"></span>
        <div class="icon right dropdownArrow" data-icon="chevron-down"></div>
    `;

    if (dropdown.dataset.default) {
    button.querySelector(".dropdownText").innerText = dropdown.dataset.default;
    } else {
    button.querySelector(".dropdownText").innerText = options[0]?.innerText ?? "";
    }

    dropdown.dataset.value = null;

    const menu = document.createElement("div");
    menu.className = "dropdownMenu";

    options.forEach(option => {
        option.className = "dropdownOption";
        option.addEventListener("click", (event) => {
            event.stopPropagation();
            SubDropdown(
                dropdown.id,
                option.dataset.value
            );
            SubDropdown(
                dropdown.id,
                false
            );
        });
        menu.appendChild(option);
    });

    dropdown.innerHTML = "";
    dropdown.appendChild(button);
    dropdown.appendChild(menu);

    const rows = Number(dropdown.dataset.rows ?? 5);
    const sampleOption = menu.querySelector(".dropdownOption");

    if (sampleOption) {
        const optionHeight = sampleOption.offsetHeight || 30;
        const gap = 5;
        const padding = 10;

        menu.style.maxHeight = `${(rows * optionHeight) + ((rows - 1) * gap) + padding}px`;
        menu.style.overflowY = "auto";
    }

    button.addEventListener("click", (event) => {
        event.stopPropagation();
        SubDropdown(
            dropdown.id,
            !dropdown.classList.contains("open")
        );
    });

    if (dropdown.dataset.width) {
        menu.style.width = dropdown.dataset.width;
        menu.style.left = "50%";
        menu.style.transform = "translateX(-50%) translateY(-8px) scale(.96)";
    }
});

function updateDropdownPosition(dropdown) {
    const menu = dropdown.querySelector(".dropdownMenu");
    if (!menu) return;

    const rect = dropdown.getBoundingClientRect();

    const spaceBottom = window.innerHeight - rect.bottom;
    const spaceTop = rect.top;

    const menuHeight = menu.scrollHeight;

    if (spaceBottom < menuHeight && spaceTop > menuHeight) {
        dropdown.classList.add("up");
    } else {
        dropdown.classList.remove("up");
    }
}

window.addEventListener("resize", () => {
    document.querySelectorAll(".dropdown.open")
        .forEach(updateDropdownPosition);
});

document.addEventListener("click", (event) => {
    document.querySelectorAll(".dropdown.open").forEach(dropdown => {
        if (!dropdown.contains(event.target)) {
            SubDropdown(dropdown.id, false);
        }
    });
});

function closeAllDropdowns(except = null) {
    document.querySelectorAll(".dropdown.open").forEach(dropdown => {
        if (dropdown !== except) {
            dropdown.classList.remove("open");
        }
    });
}

// Debug shortcut (Ctrl + Y)
window.addEventListener("keydown", (event) => {
    if (event.key.toLowerCase() === "y" && event.ctrlKey) {
        console.log(currentPage + " currentPage");
        console.log(previousPage + " previousPage");
        SubCheckbox("sound", "toggle");
        SubSwitch("music", "toggle");
        console.log(SubDropdown("difficulty1"))
    }
});