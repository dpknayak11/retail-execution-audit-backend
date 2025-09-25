(# Retail Execution Audit System Backend

## Setup
1. Install dependencies:
	```powershell
	npm install
	```
2. Set .env values (see .env file for example)
3. Start MongoDB cluster (replicaSet: rs0)
4. Seed admin + template:
	```powershell
	npm run seed
	```
5. Start server:
	```powershell
	npm run dev
	```


## API Example (curl)

### Register
```powershell
curl -X POST http://localhost:5000/api/auth/register -H "Content-Type: application/json" -d '{"name":"test","email":"test@x.com","password":"test123"}'
```
**Postman:**
POST http://localhost:5000/api/auth/register
Body (JSON):
{
  "name": "test",
  "email": "test@x.com",
  "password": "test123"
}

### Login
```powershell
curl -X POST http://localhost:5000/api/auth/login -H "Content-Type: application/json" -d '{"email":"admin@audit.com","password":"admin123"}'
```
**Postman:**
POST http://localhost:5000/api/auth/login
Body (JSON):
{
  "email": "admin@audit.com",
  "password": "admin123"
}

### Create Template
```powershell
curl -X POST http://localhost:5000/api/templates -H "Authorization: Bearer <token>" -H "Content-Type: application/json" -d '{"title":"New Temp","body":{"q1":"Question?"}}'
```
**Postman:**
POST http://localhost:5000/api/templates
Headers:
  Authorization: Bearer <token>
Body (JSON):
{
  "title": "New Temp",
  "body": {
    "q1": "Question?"
  }
}

### List Templates
```powershell
curl -X GET http://localhost:5000/api/templates -H "Authorization: Bearer <token>"
```
**Postman:**
GET http://localhost:5000/api/templates
Headers:
  Authorization: Bearer <token>

### Publish Template
```powershell
curl -X PUT http://localhost:5000/api/templates/<id>/publish -H "Authorization: Bearer <token>"
```
**Postman:**
PUT http://localhost:5000/api/templates/<id>/publish
Headers:
  Authorization: Bearer <token>

### Submit Audit
```powershell
curl -X POST http://localhost:5000/api/audit/submit -H "Authorization: Bearer <token>" -H "Content-Type: application/json" -d '{"templateId":"<id>","response":{"q1":true,"q2":false}}'
```
**Postman:**
POST http://localhost:5000/api/audit/submit
Headers:
  Authorization: Bearer <token>
Body (JSON):
{
  "templateId": "<id>",
  "response": {
    "q1": true,
    "q2": false
  }
}

### Get My Audits
```powershell
curl -X GET http://localhost:5000/api/audit -H "Authorization: Bearer <token>"
```
**Postman:**
GET http://localhost:5000/api/audit
Headers:
  Authorization: Bearer <token>

## Folder Structure
```
backend/
  app.js
  package.json
  .env
  db/db.js
  models/user.js, tempates.js, audit.js
  controller/auth.js, template.js, audit.js
  routes/auth.js, tempates.js, audit.js
  middleware/auth.js
  script/seed.js
  README.md
```

## Notes
- Use plain JS, async/await
- Short comments in Hinglish
- JWT auth, bcrypt password
- MongoDB cluster (replicaSet)
- Joi for validation
- Admin user + sample template seeded
