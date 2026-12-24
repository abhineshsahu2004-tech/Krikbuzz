CREATE TABLE IF NOT EXISTS fans(id TEXT PRIMARY KEY,email TEXT UNIQUE,name TEXT,salt TEXT,hash TEXT,role TEXT DEFAULT 'fan');
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,fan TEXT,expires INTEGER);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS balls(seq INTEGER PRIMARY KEY,time INTEGER,payload TEXT);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS picks(fan TEXT,cycle INTEGER,innings INTEGER,ov INTEGER,bucket TEXT,points INTEGER,PRIMARY KEY(fan,cycle,innings,ov));
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS chat(id INTEGER PRIMARY KEY AUTOINCREMENT,fan TEXT,name TEXT,text TEXT,sent INTEGER);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS chat_user ON chat(fan,sent);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS cache(k TEXT PRIMARY KEY,body TEXT,expiry INTEGER);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS calls(id INTEGER PRIMARY KEY AUTOINCREMENT,sent INTEGER);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS pushsubs(endpoint TEXT PRIMARY KEY,sub TEXT);
