# Project Management System with DevOps (4 Tools)

A professional **Project Management System** built with Node.js + Express that demonstrates DevOps best practices using Ansible, Docker, Kubernetes, and GitHub Actions.

## What You Can Do

- Create and manage multiple projects
- Add tasks within projects with priority levels (low, medium, high)
- Set task status (to do, in progress, completed)
- Add due dates to tasks
- Filter tasks by status
- View real-time statistics

## Tech Stack

**Backend:**
- Node.js + Express
- In-memory task/project store
- MongoDB connection status check (`mongodb`)
- RESTful API

**Frontend:**
- HTML5 + CSS3
- Modern dashboard UI
- JavaScript (vanilla, no frameworks)
- Real-time task filtering and management

**DevOps Tools Applied:**

1. **Ansible** - automated server provisioning and Docker Compose deployment
2. **Docker** - containerization for consistent environment
3. **Kubernetes** - orchestration for scaling and reliability
4. **GitHub Actions** - CI/CD pipeline for automated testing and deployment

## Project Structure

- `src/app.js` - Express API with projects and tasks endpoints
- `src/index.js` - Server bootstrap
- `public/index.html` - Professional dashboard
- `test/app.test.js` - Comprehensive test suite (5 tests)
- `Dockerfile` - Container image definition
- `docker-compose.yml` - Local development setup
- `ansible/deploy.yml` - Provision + deploy playbook
- `ansible/inventory.ini` - Target host inventory
- `k8s/deployment.yaml` - Kubernetes deployment manifest
- `k8s/service.yaml` - Kubernetes service manifest
- `.github/workflows/ci-cd.yml` - CI/CD pipeline
- `README.md` - This file

## Run Locally

```bash
npm install
npm start
```

Open: `http://localhost:3000`

### API Endpoints

**Projects:**
- `GET /api/projects` - List all projects
- `POST /api/projects` - Create project
- `GET /api/projects/:projectId` - Get project with tasks
- `PATCH /api/projects/:projectId` - Update project
- `DELETE /api/projects/:projectId` - Delete project

**Tasks:**
- `GET /api/tasks` - List tasks (supports filtering by projectId, status, priority)
- `POST /api/tasks` - Create task
- `GET /api/tasks/:taskId` - Get task
- `PATCH /api/tasks/:taskId` - Update task
- `DELETE /api/tasks/:taskId` - Delete task

**Stats:**
- `GET /api/stats` - Get system statistics
- `GET /api/database/status` - Get backend database connection status
- `GET /health` - Health check

### MongoDB Connection (Local)

You can connect the backend to MongoDB for real database connectivity status.

Environment variables used by the app:

- `MONGO_URI` (default: `mongodb://127.0.0.1:27017/devops_db`)
- `MONGO_DB_NAME` (default: `devops_db`)
- `MONGO_MAX_POOL_SIZE` (default: `20`)
- `MONGO_MIN_POOL_SIZE` (default: `0`)

Using Docker Compose (starts app + MongoDB):

```bash
docker compose up --build
```

Then open `http://localhost:3000` and the header badge will show MongoDB connection status.

## Run Tests

```bash
npm test
```

All 5 tests pass:
- Health check validation
- Project creation
- Task creation within project
- Task status update
- Statistics accuracy

## Run with Docker

Build and run:

```bash
docker build -t project-management-app .
docker run -p 3000:3000 project-management-app
```

Or with compose:

```bash
docker compose up --build
```

## Deploy to Kubernetes

1. Update the image name in `k8s/deployment.yaml`:

```yaml
image: your-dockerhub-username/project-management-app:latest
```

2. Apply manifests:

```bash
kubectl apply -f k8s/deployment.yaml
kubectl apply -f k8s/service.yaml
```

3. Verify deployment:

```bash
kubectl get pods
kubectl get svc
kubectl logs -f deployment/project-management-app
```

## Deploy with Ansible

1. Install Ansible on your control machine.
2. Update target host in `ansible/inventory.ini`.
3. Run:

```bash
ansible-playbook ansible/deploy.yml
```

This playbook installs Docker, copies this project to the server, and runs `docker compose up -d --build`.

## GitHub Actions CI/CD

Workflow: `.github/workflows/ci-cd.yml`

**On Pull Request to main:**
- Install dependencies
- Run test suite

**On Push to main:**
- Install dependencies
- Run test suite
- Build Docker image
- Push to Docker Hub
- Deploy to Kubernetes (if `KUBE_CONFIG_DATA` secret is configured)

**Setup:**

1. Create repository on GitHub
2. Add secrets:
   - `DOCKERHUB_USERNAME`
   - `DOCKERHUB_TOKEN`
   - `KUBE_CONFIG_DATA` (base64 encoded kubeconfig, optional)
3. Push code to main branch

## GitHub Commands

If you need to show basic GitHub usage during demo, use these commands from the project root:

```bash
git status
git add .
git commit -m "DevOps mini project update"
git push origin main
```

For branching:

```bash
git checkout -b feature-name
git checkout main
```

## Features & Benefits

### Software Quality
- Automated testing (5 comprehensive tests)
- All tests pass successfully
- Health check endpoint for monitoring

### Developer Experience
- RESTful API design
- Clear error messages
- Flexible filtering on tasks

### Production Readiness
- Liveness and readiness probes in K8s
- Horizontal scaling support (2 replicas)
- Containerized for consistency
- Automated CI/CD pipeline
- Load balancer service in K8s

## Demo Flow

1. **Local Development:**
   - npm start
   - Create projects and tasks via UI
   - npm test to validate all endpoints

2. **Containerization:**
   - docker build and docker compose up
   - Verify app runs in container
   - Check that UI works identically

3. **Deployment:**
   - kubectl apply manifests
   - Show 2 replicas running
   - Demonstrate load balancer access
   - kubectl logs show requests across instances

4. **CI/CD:**
   - Push code to GitHub
   - GitHub Actions runs tests automatically
   - Docker image builds and pushes to registry
   - New image ready for k8s deployment

## Project Summary

This is a **real, working application** (not just boilerplate) that demonstrates:
- Software engineering best practices
- API design and implementation
- Modern frontend development
- Docker containerization
- Kubernetes orchestration
- Automated CI/CD pipelines

Perfect for DevOps portfolio projects and technical interviews.
