CREATE TABLE fans(id TEXT PRIMARY KEY,email TEXT UNIQUE,name TEXT,salt TEXT,hash TEXT,role TEXT DEFAULT 'fan');
--> statement-breakpoint
CREATE TABLE sessions(token TEXT PRIMARY KEY,fan TEXT,expires INTEGER);
--> statement-breakpoint
CREATE TABLE balls(seq INTEGER PRIMARY KEY,time INTEGER,payload TEXT);
--> statement-breakpoint
CREATE TABLE picks(fan TEXT,cycle INTEGER,innings INTEGER,ov INTEGER,bucket TEXT,points INTEGER,PRIMARY KEY(fan,cycle,innings,ov));
--> statement-breakpoint
CREATE TABLE chat(id INTEGER PRIMARY KEY AUTOINCREMENT,fan TEXT,name TEXT,text TEXT,sent INTEGER);
--> statement-breakpoint
CREATE INDEX chat_user ON chat(fan,sent);
--> statement-breakpoint
CREATE TABLE cache(k TEXT PRIMARY KEY,body TEXT,expiry INTEGER);
--> statement-breakpoint
CREATE TABLE calls(id INTEGER PRIMARY KEY AUTOINCREMENT,sent INTEGER);
--> statement-breakpoint
CREATE TABLE pushsubs(endpoint TEXT PRIMARY KEY,sub TEXT);
