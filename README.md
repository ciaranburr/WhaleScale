WhaleScale - Web-Based Whale Measurement Tool
=============================================

🐋 PROJECT OVERVIEW
-------------------
WhaleScale is a production-ready web-based tool designed to assist marine biologists, researchers, students, teachers, and whale enthusiasts in measuring and analyzing whale dimensions from aerial photographs.

The platform provides a comprehensive suite of measurement tools and data management capabilities, enabling users to:
- Accurately measure whale dimensions from drone and aerial imagery using multiple measurement types (length, curve, area, angle)
- **Store and manage whale data persistently** across research sessions with user authentication
- Use the **curved line tool** to trace whale spines and compute flexible body lengths
- **Track individual whales over time** with comprehensive measurement history and data organization
- Calculate body condition indices and **uncertainty quantification** using integrated Xcertainty Bayesian analysis
- **Collaborate with research teams** through secure user accounts and data sharing capabilities
- Export measurement data for further statistical analysis and research publication

WhaleScale is built around and extends functionality from several open-source photogrammetric toolkits:
- **MorphoMetriX** – for length and body dimension estimation
- **Collatrix** – for annotation and image metadata extraction  
- **Xcertainty** – for Bayesian uncertainty quantification in measurements

**Platform Evolution:** WhaleScale has evolved from a single-session prototype into a full-featured research platform with user authentication, persistent PostgreSQL database storage, Docker-based deployment, and advanced statistical analysis capabilities that serve active research workflows.


⚙️ DEPENDENCIES
---------------
> Python (Backend)
- Python 3.10+
- Django 5.1.5
- numpy 2.2.3
- pandas 2.2.3
- scipy 1.15.2
- pymc 5.21.0
- psycopg2-binary ≥ 2.9.0
- gunicorn
- python-decouple
- pyexiftool 0.5.5
- django-cors-headers 4.3.1

> Node.js (Frontend)
- React 19.0.0
- react-scripts 5.0.1
- exifr 7.0.0
- web-vitals 4.2.4
- cra-template 1.2.0

> Database & Infrastructure
- PostgreSQL 13+
- Docker & Docker Compose
- Nginx (reverse proxy)
- SSL/TLS via Let's Encrypt

MMI CODEX
- MorphoMetriX-V2 2.2.1 (last accessed 4/30/2025)
- CollatriX 2.0.0 (last accessed 4/30/2025)
- Xcertainty (No release) (last accessed 4/30/2025) Last commit: e3cffc6


💻 LOCAL DEVELOPMENT SETUP
--------------------------
1. Clone the repository:
   $ git clone <repository_url>
   $ cd whale_scale

2. Set up a Python virtual environment:
   $ python -m venv venv
   $ source venv/bin/activate
   $ pip install -r requirements.txt

3. Set up environment variables:
   $ cp .env.example .env
   # Edit .env with your database and secret key settings

4. Start the Django backend server:
   $ python manage.py makemigrations
   $ python manage.py migrate
   $ python manage.py runserver
   Access: http://127.0.0.1:8000/

5. In a new terminal, install and start the frontend:
   $ cd whale_scale/frontend
   $ npm install
   $ npm start
   Access: http://localhost:3000

> For more detailed dev setup, refer to: DEVELOPER_GUIDE.md in doc/technical_documentation/


🐳 DEPLOYMENT OVERVIEW (Docker + CI/CD)
---------------------------------------
WhaleScale supports full production deployment via Docker and GitLab CI/CD pipelines. The production environment includes:

- Multi-container Docker setup (frontend, backend, database, nginx)
- Nginx reverse proxy with SSL termination
- PostgreSQL database with persistent volumes
- Automated SSL certificate management via Certbot
- GitLab CI/CD pipeline with automated testing and deployment
- User authentication and session management
- Persistent data storage across container restarts

**Production Architecture:**
- Frontend: React SPA served via Nginx
- Backend: Django REST API with gunicorn
- Database: PostgreSQL with volume persistence
- Proxy: Nginx with SSL/TLS termination
- Domain: Hosted with Let's Encrypt certificates

To run Docker in production mode locally:
   $ docker-compose -f docker-compose.prod.yml up -d --build

> For full deployment steps (VCM setup, certbot, pipeline), see: DEPLOYMENT_GUIDE.md in doc/technical_documentation/


🔧 KEY FEATURES
---------------
- **Multi-measurement Support**: Length, curve, area, angle, and body condition analysis
- **User Management**: Secure registration, authentication, and session handling
- **Data Persistence**: PostgreSQL backend with comprehensive measurement storage
- **Whale Tracking**: Organize measurements by individual whale across multiple sessions
- **Uncertainty Analysis**: Integrated Xcertainty for Bayesian measurement precision
- **Image Management**: EXIF metadata extraction and image organization
- **Export Capabilities**: JSON and CSV export for external analysis
- **Responsive Design**: Works across desktop and tablet devices


📁 PROJECT STRUCTURE HIGHLIGHTS
-------------------------------

```text
whale_scale/
├── whale_scale/                # Django backend project
│   ├── accounts/               # User authentication and management
│   ├── frontend/               # React frontend source code
│   ├── main/                   # Core Django app logic and views
│   └── MMI_codex/              # Measurement engine (Collatrix, MorphoMetriX, Xcertainty)
├── nginx/                      # Nginx configuration for production
├── docker-compose.yml          # Docker setup for local development
├── docker-compose.prod.yml     # Docker setup for production deployment
├── .gitlab-ci.yml              # GitLab CI/CD pipeline configuration
├── requirements.txt            # Backend Python dependencies
├── .env.example                # Environment variables template
doc/
└── technical_documentation/
    ├── DEPLOYMENT_GUIDE.md     # Full production deployment steps
    └── DEVELOPER_GUIDE.md      # Local development setup instructions
```


📊 CURRENT STATUS
----------------
WhaleScale is actively deployed and serving research workflows. The platform supports:
- Multi-user research teams with secure data isolation
- Persistent storage of whale measurements and metadata
- Advanced statistical analysis through Xcertainty integration
- Production-grade deployment with SSL and automated backups

**Live Platform**: 
- Primary: https://whalescale.colab.duke.edu/
- Mirror: https://vcm-47955.vm.duke.edu/

Access is available to researchers and authorized users through the registration system.


📤 CONTACT & CONTRIBUTIONS
--------------------------
**For technical questions or platform access:**
- Ciaran Burr: ciaranburr2005@gmail.com

For issues, questions, or contributions related to the original course project, please contact the development team through your course repository or organizational contact point.

For technical documentation and deployment guides, see the `doc/technical_documentation/` directory.