import { UI, Config } from './home-config.js'

export async function register() {
    const username = UI.regUser.value;
    const password = UI.regPass.value;

    const res = await fetch(
    `${Config.SERVER}/api/register?`, 
        {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ username, password }),
        }
    );

    const data = await res.json();

    if (data.success) {
        alert("Registered successfully!");
    } else {
        alert(data.error);
    }
}

export async function login() {
    const username = UI.logUser.value;
    const password = UI.logPass.value;

    const res = await fetch(
        `${Config.SERVER}/api/login?`, 
        {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ username, password }),
        }
    );

    const data = await res.json();

    if (data.success) {
        Config.isGrantAccess = data.isGrantAccess;
        UI.beforeLog.style.display = "none";
        UI.afterLog.style.display = "flex";
        UI.userOut.textContent = `Welcome ${username}`;
        alert("Logged-in successfully!");
    } else {
        alert(data.error);
    }
}