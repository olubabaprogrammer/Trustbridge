import Database from "better-sqlite3";
const db = new Database(".data/trustbridge.db");

const businesses = db.prepare("SELECT * FROM Business").all();
console.log("Businesses:", JSON.stringify(businesses, null, 2));

const users = db.prepare("SELECT id, fullName, email, role, businessId, realm FROM User").all();
console.log("Users:", JSON.stringify(users, null, 2));
