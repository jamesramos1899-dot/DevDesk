# DevDesk – IT Help Desk and Ticket Management System

A full-stack help desk app for submitting IT support tickets, assigning them to technicians and tracking them until they are resolved.

| Layer | Technology |
|---|---|
| Frontend | React 19 + Vite, Tailwind CSS v4, React Router, Axios (`devdesk-client/`) |
| Backend | ASP.NET Core Web API (.NET 10), C# (`DevDesk/`) |
| Database | Microsoft SQL Server (LocalDB by default) via Entity Framework Core 10 |
| Auth | JWT bearer tokens, BCrypt password hashing, role-based authorization |
| API docs | Swagger UI + Postman collection (`DevDesk.postman_collection.json`) |

## Running locally

**You need:** .NET 10 SDK, Node 20+, and SQL Server or SQL Server Express LocalDB (installed with Visual Studio).

### 1. API

```bash
cd DevDesk
dotnet run --launch-profile http
```

* The API runs on http://localhost:5251. Swagger is at http://localhost:5251/swagger.
* On first start the app **creates the `DevDeskDb` database, applies migrations and adds demo data**.
* The connection string is in `appsettings.json` (`ConnectionStrings:DefaultConnection`). To use a full SQL Server instance, change it, for example to `Server=.;Database=DevDeskDb;Trusted_Connection=True;TrustServerCertificate=True`.
* `Jwt:Key` must be a secret of at least 32 bytes. A random development key is in `appsettings.Development.json`, and that file is git-ignored. In production, set it with `dotnet user-secrets` or the `Jwt__Key` environment variable.

### 2. Client

```bash
cd devdesk-client
npm install
npm run dev
```

Open http://localhost:5173. The Vite dev server proxies `/api` to the API.

### Demo accounts (password `Password@123`)

| Role | Email |
|---|---|
| Administrator | admin@devdesk.local |
| Technician | tech@devdesk.local, sara@devdesk.local |
| Employee | employee@devdesk.local, mark@devdesk.local |

## Features

**Employee:** register and log in, submit tickets with a category and priority, view and filter their own tickets, follow the status timeline, add remarks, and edit or cancel tickets while they are still *Pending*.

**IT Technician:** dashboard of their assignments, assigned (open) and completed ticket lists, status updates (*In Progress*, *On Hold*, *Resolved*), solutions and remarks, and a personal profile with a specialization field.

**Administrator:** dashboard statistics (by status, priority and category; average resolution time; unassigned and critical counts), management of employees, technicians and admins (create, edit, reset password, deactivate), assigning and reassigning tickets with each technician's workload shown, managing categories, monitoring and filtering every ticket, setting any status (including *Closed*), and date-range reports with technician performance, CSV export and print.

### Ticket lifecycle

```
Pending ──assign──► Assigned ──► In Progress ⇄ On Hold ──► Resolved ──► Closed (admin)
   └──cancel (employee)──► Cancelled
```

Every assignment and status change is written to the ticket's activity log.

## API overview

| Method & route | Who | Purpose |
|---|---|---|
| `POST /api/auth/register` · `POST /api/auth/login` · `GET /api/auth/me` | public / any | Authentication |
| `GET/PUT /api/profile` · `PUT /api/profile/password` | any | Own profile |
| `GET /api/tickets` | any (scoped by role) | List with filters `status, priority, categoryId, assignedToId, unassigned, scope=open\|completed, search, page, pageSize` |
| `GET /api/tickets/{id}` | owner / assignee / admin | Ticket detail and remarks |
| `POST /api/tickets` · `PUT /api/tickets/{id}` · `POST /api/tickets/{id}/cancel` | employee (own, pending) | Submit, edit, cancel |
| `PUT /api/tickets/{id}/assign` | admin | Assign a technician |
| `PUT /api/tickets/{id}/status` | assigned technician / admin | Status, solution and remark |
| `POST /api/tickets/{id}/remarks` | anyone with access | Add a remark |
| `GET/POST/PUT/DELETE /api/categories` | read: any · write: admin | Categories |
| `GET/POST/PUT/DELETE /api/users`, `GET /api/users/technicians` | admin | User management |
| `GET /api/dashboard/stats` · `GET /api/dashboard/report?from&to` | admin | Statistics and reports |
| `GET /api/dashboard/my-stats` | any | Personal counters |

## Database migrations

`dotnet-ef` is installed as a local tool (`dotnet-tools.json`):

```bash
dotnet tool restore
cd DevDesk
dotnet ef migrations add <Name> -o Data/Migrations
dotnet ef database update   # optional – the app also migrates on startup
```

## Project structure

```
DevDesk/                      ASP.NET Core Web API
  Controllers/                Auth, Profile, Tickets, Categories, Users, Dashboard
  Data/                       AppDbContext, DbSeeder, Migrations/
  Dtos/                       Request/response records with validation attributes
  Models/                     Entities and enums (User, Ticket, Category, TicketRemark)
  Services/                   JWT token service, EF projections
devdesk-client/               React + Tailwind SPA
  src/api/                    Axios client with JWT interceptor
  src/context/                AuthContext
  src/components/             Layout, UI kit, TicketTable, AssignModal
  src/pages/                  Login, Register, Dashboard, Tickets, TicketForm, TicketDetail, Profile
  src/pages/admin/            Users, Categories, Reports
```
