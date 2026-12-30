// Production demo data seeding script.
//
// Creates realistic jobs, candidate accounts with PDF resumes, and applications
// for demonstration purposes. Safe to run multiple times (idempotent).
//
// IMPORTANT: This script requires explicit production confirmation via
// --confirm-production flag to prevent accidental writes.
//
// NOTE ON PDF STORAGE:
// The application currently does not support persistent PDF storage (no S3,
// Supabase Storage, or similar configured). This script generates PDFs locally
// for reference and documentation, but only resume_text is stored in the
// database and used by the ranking system. To add PDF support, integrate a
// persistent storage mechanism and update the candidate creation flow.

import { writeFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { Client } from "pg";
import { loadConfig } from "@cps-template/shared";
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";

// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------

const DEMO_TAG = "demo-seed-v1";
const DEMO_CANDIDATE_EMAIL_PREFIX = "demo-candidate-";
const DEMO_CANDIDATE_DOMAIN = "democandidates.test";
const PDF_OUTPUT_DIR = "./resumes-demo";

// Company selection: Set this to target a specific company.
// Leave as null to auto-select the first company with recruiters.
// For production, this should be explicitly configured.
const TARGET_COMPANY_ID: string | null = null;
const TARGET_COMPANY_NAME: string | null = null; // Optional: validate by name

// ---------------------------------------------------------------------------
// Command line args
// ---------------------------------------------------------------------------

const args = process.argv.slice(2);
const confirmProduction = args.includes("--confirm-production");
const dryRun = args.includes("--dry-run");

if (args.includes("--help") || args.includes("-h")) {
  console.log("Production Demo Data Seeder");
  console.log();
  console.log("Usage: node db/seed-production-demo.ts [options]");
  console.log();
  console.log("Options:");
  console.log("  --dry-run              Preview what would be created without making changes");
  console.log("  --confirm-production   Required flag to write to production databases");
  console.log("  --help, -h             Show this help message");
  console.log();
  console.log("Configuration:");
  console.log("  Set TARGET_COMPANY_ID in the script to explicitly target a company.");
  console.log("  For production use, TARGET_COMPANY_ID should always be configured.");
  console.log();
  console.log("Note on PDF Storage:");
  console.log("  This script generates PDFs locally for reference, but the application");
  console.log("  does not currently support persistent PDF storage. Only resume_text is");
  console.log("  stored in the database and used for ranking.");
  console.log();
  process.exit(0);
}

// ---------------------------------------------------------------------------
// Realistic demo data
// ---------------------------------------------------------------------------

interface JobPosting {
  title: string;
  description: string;
  status: "open";
  headcount: number;
}

const DEMO_JOBS: JobPosting[] = [
  {
    title: "Junior Full Stack Developer",
    description: `We are looking for a motivated Junior Full Stack Developer to join our growing engineering team.

Responsibilities:
• Develop and maintain web applications using React, TypeScript, and Node.js
• Build RESTful APIs with Express.js and PostgreSQL
• Write clean, maintainable, and well-tested code
• Collaborate with designers and product managers
• Participate in code reviews and agile ceremonies

Required Skills:
• 1-2 years of experience with JavaScript/TypeScript
• Strong understanding of React and modern frontend development
• Experience with Node.js and Express.js
• Familiarity with PostgreSQL or other relational databases
• Understanding of REST API design principles
• Git version control proficiency

Nice to Have:
• Experience with Next.js or other React frameworks
• Knowledge of Docker and containerization
• CI/CD pipeline experience
• Testing frameworks (Jest, Vitest, React Testing Library)

Location: Remote
Employment Type: Full-time
Experience Level: Junior (1-3 years)`,
    status: "open",
    headcount: 2,
  },
  {
    title: "Machine Learning Engineer",
    description: `Join our AI team to build and deploy cutting-edge machine learning models that power our core product features.

Responsibilities:
• Design, develop, and deploy machine learning models
• Build scalable ML pipelines for training and inference
• Optimize model performance and accuracy
• Collaborate with data scientists and engineers
• Monitor and improve production ML systems

Required Skills:
• 3+ years of experience in machine learning engineering
• Strong Python programming skills
• Experience with PyTorch or TensorFlow
• Knowledge of scikit-learn and pandas
• Understanding of ML model evaluation metrics
• Experience with model deployment and monitoring

Nice to Have:
• Experience with large language models (LLMs)
• Knowledge of MLOps practices
• Familiarity with cloud platforms (AWS, GCP, Azure)
• Experience with Docker and Kubernetes
• Publications or contributions to ML research

Location: Remote/Hybrid
Employment Type: Full-time
Experience Level: Mid to Senior (3-6 years)`,
    status: "open",
    headcount: 1,
  },
  {
    title: "Backend Software Engineer",
    description: `We're seeking an experienced Backend Software Engineer to build robust, scalable server-side applications.

Responsibilities:
• Design and implement backend services using Java and Spring Boot
• Build and optimize SQL databases and queries
• Develop RESTful APIs for frontend and mobile clients
• Implement authentication and authorization systems
• Write comprehensive unit and integration tests
• Deploy and maintain services using Docker and Kubernetes

Required Skills:
• 3-5 years of backend development experience
• Strong Java programming skills
• Experience with Spring Boot framework
• Proficiency in SQL and database design
• REST API design and implementation
• Understanding of microservices architecture

Nice to Have:
• Experience with event-driven architectures
• Knowledge of message queues (RabbitMQ, Kafka)
• Cloud deployment experience (AWS, GCP)
• Performance optimization and profiling
• Security best practices

Location: Remote
Employment Type: Full-time
Experience Level: Mid-level (3-5 years)`,
    status: "open",
    headcount: 2,
  },
  {
    title: "Frontend Developer",
    description: `Looking for a creative Frontend Developer to build beautiful, responsive user interfaces.

Responsibilities:
• Build responsive web applications using React
• Implement pixel-perfect designs from Figma mockups
• Write clean, modern JavaScript/TypeScript code
• Optimize frontend performance and bundle sizes
• Ensure cross-browser compatibility
• Collaborate with UX designers and backend engineers

Required Skills:
• 2-4 years of frontend development experience
• Expert knowledge of React and modern JavaScript
• Strong CSS skills and responsive design principles
• Experience with TypeScript
• Understanding of web accessibility (WCAG)
• Git and modern development workflows

Nice to Have:
• Experience with Next.js or Remix
• Knowledge of CSS frameworks (Tailwind, Styled Components)
• Animation and interaction design skills
• Testing experience (Jest, Cypress)
• Design system experience

Location: Remote
Employment Type: Full-time
Experience Level: Mid-level (2-4 years)`,
    status: "open",
    headcount: 1,
  },
  {
    title: "Data Analyst",
    description: `We're looking for a Data Analyst to turn data into actionable insights that drive business decisions.

Responsibilities:
• Analyze large datasets to identify trends and patterns
• Create dashboards and reports using Power BI and Excel
• Write SQL queries to extract and transform data
• Build statistical models using Python
• Present findings to stakeholders
• Collaborate with product and engineering teams

Required Skills:
• 2-3 years of data analysis experience
• Strong SQL skills for data extraction and analysis
• Proficiency in Python (pandas, numpy, matplotlib)
• Experience with Excel for data manipulation
• Knowledge of Power BI or Tableau
• Understanding of statistical methods

Nice to Have:
• Experience with machine learning basics
• Knowledge of A/B testing and experimental design
• Familiarity with data warehousing concepts
• Experience with big data tools (Spark, Hadoop)
• Business intelligence experience

Location: Remote
Employment Type: Full-time
Experience Level: Mid-level (2-4 years)`,
    status: "open",
    headcount: 1,
  },
];

interface CandidateProfile {
  name: string;
  skills: string[];
  experience: string;
  education: string;
  projects: string[];
  workExperience: Array<{ title: string; company: string; duration: string; description: string }>;
  certifications?: string[];
  strength: "strong" | "medium" | "weak"; // For job matching
  targetJobs: number[]; // Index of jobs they should match well with
}

const DEMO_CANDIDATES: CandidateProfile[] = [
  // Strong Full Stack candidates (Jobs 0)
  {
    name: "Sarah Johnson",
    skills: ["React", "TypeScript", "Node.js", "PostgreSQL", "Express.js", "Git", "REST APIs", "Jest"],
    experience: "2 years",
    education: "B.S. Computer Science, University of California, 2022",
    projects: [
      "Built a real-time chat application using React, Node.js, Socket.io and MongoDB",
      "Developed an e-commerce platform with Next.js, Stripe integration, and PostgreSQL backend",
    ],
    workExperience: [
      {
        title: "Junior Software Developer",
        company: "TechStart Inc",
        duration: "Jan 2023 - Present",
        description: "Developed full-stack features using React and Node.js for SaaS platform. Implemented RESTful APIs and optimized database queries.",
      },
      {
        title: "Software Engineering Intern",
        company: "WebCorp Solutions",
        duration: "Jun 2022 - Dec 2022",
        description: "Built frontend components in React and contributed to backend services using Express.js and PostgreSQL.",
      },
    ],
    certifications: ["AWS Cloud Practitioner"],
    strength: "strong",
    targetJobs: [0],
  },
  {
    name: "Michael Chen",
    skills: ["JavaScript", "React", "Node.js", "MongoDB", "Express", "Docker", "Git", "TypeScript"],
    experience: "2 years",
    education: "B.Tech Information Technology, MIT, 2022",
    projects: [
      "Created a task management app with React frontend and Node.js/Express backend",
      "Built RESTful APIs for mobile app backend with authentication and authorization",
    ],
    workExperience: [
      {
        title: "Full Stack Developer",
        company: "StartupHub",
        duration: "Mar 2023 - Present",
        description: "Develop and maintain full-stack applications using React, TypeScript, Node.js, and MongoDB. Implemented CI/CD pipelines using Docker.",
      },
      {
        title: "Web Development Intern",
        company: "Digital Solutions Ltd",
        duration: "Jul 2022 - Feb 2023",
        description: "Assisted in building web applications with JavaScript, React, and Node.js.",
      },
    ],
    strength: "strong",
    targetJobs: [0],
  },
  {
    name: "Emily Rodriguez",
    skills: ["React", "TypeScript", "Node.js", "PostgreSQL", "Next.js", "Vitest", "Git"],
    experience: "1.5 years",
    education: "B.S. Software Engineering, Stanford University, 2023",
    projects: [
      "Built a portfolio website generator using Next.js and TypeScript",
      "Developed a REST API for blog platform with Node.js and PostgreSQL",
    ],
    workExperience: [
      {
        title: "Software Developer",
        company: "CloudTech Systems",
        duration: "Jun 2023 - Present",
        description: "Develop full-stack features using React, TypeScript, and Node.js. Write unit and integration tests using Vitest.",
      },
    ],
    strength: "strong",
    targetJobs: [0],
  },

  // Strong ML candidates (Job 1)
  {
    name: "Dr. Rahul Sharma",
    skills: ["Python", "PyTorch", "TensorFlow", "scikit-learn", "pandas", "Docker", "MLOps", "AWS"],
    experience: "5 years",
    education: "Ph.D. Computer Science (Machine Learning), Carnegie Mellon University, 2020",
    projects: [
      "Developed a deep learning model for image classification achieving 95% accuracy using PyTorch",
      "Built an ML pipeline for real-time fraud detection using scikit-learn and Apache Kafka",
    ],
    workExperience: [
      {
        title: "Senior ML Engineer",
        company: "AI Innovations Corp",
        duration: "Jan 2022 - Present",
        description: "Lead ML model development using PyTorch and TensorFlow. Deploy models to production using Docker and Kubernetes. Implement MLOps best practices.",
      },
      {
        title: "Machine Learning Engineer",
        company: "DataScience Solutions",
        duration: "Aug 2020 - Dec 2021",
        description: "Developed predictive models using Python, scikit-learn, and pandas. Optimized model performance and deployed to AWS.",
      },
    ],
    certifications: ["AWS Certified Machine Learning - Specialty"],
    strength: "strong",
    targetJobs: [1],
  },
  {
    name: "Jennifer Wu",
    skills: ["Python", "PyTorch", "scikit-learn", "pandas", "numpy", "ML pipelines", "model evaluation"],
    experience: "4 years",
    education: "M.S. Artificial Intelligence, Georgia Tech, 2021",
    projects: [
      "Built NLP model for sentiment analysis using PyTorch and transformers library",
      "Created ML pipeline for customer churn prediction with 88% accuracy using scikit-learn",
    ],
    workExperience: [
      {
        title: "Machine Learning Engineer",
        company: "TechML Inc",
        duration: "Mar 2021 - Present",
        description: "Design and deploy ML models using PyTorch and scikit-learn. Build scalable ML pipelines for training and inference. Monitor production ML systems.",
      },
      {
        title: "Data Scientist",
        company: "Analytics Pro",
        duration: "Jun 2020 - Feb 2021",
        description: "Developed machine learning models for business problems using Python and scikit-learn.",
      },
    ],
    strength: "strong",
    targetJobs: [1],
  },
  {
    name: "David Kim",
    skills: ["Python", "TensorFlow", "PyTorch", "scikit-learn", "MLOps", "Docker", "Kubernetes"],
    experience: "4 years",
    education: "M.S. Computer Science, University of Washington, 2020",
    projects: [
      "Developed computer vision model for object detection using PyTorch and YOLO",
      "Built recommendation system using TensorFlow and collaborative filtering",
    ],
    workExperience: [
      {
        title: "ML Engineer",
        company: "DeepTech AI",
        duration: "Feb 2021 - Present",
        description: "Build and deploy machine learning models using PyTorch and TensorFlow. Implement ML pipelines and monitoring systems. Use Docker and Kubernetes for deployment.",
      },
      {
        title: "Junior Data Scientist",
        company: "Data Insights Ltd",
        duration: "Jul 2020 - Jan 2021",
        description: "Developed predictive models using Python, scikit-learn, and TensorFlow.",
      },
    ],
    certifications: ["TensorFlow Developer Certificate"],
    strength: "strong",
    targetJobs: [1],
  },

  // Strong Backend candidates (Job 2)
  {
    name: "James Anderson",
    skills: ["Java", "Spring Boot", "SQL", "PostgreSQL", "REST APIs", "Docker", "Microservices", "Git"],
    experience: "4 years",
    education: "B.S. Computer Science, University of Texas, 2020",
    projects: [
      "Built microservices architecture using Spring Boot and Docker with PostgreSQL database",
      "Developed REST API for inventory management system handling 10K+ requests per minute",
    ],
    workExperience: [
      {
        title: "Backend Engineer",
        company: "Enterprise Solutions Inc",
        duration: "Jan 2022 - Present",
        description: "Design and implement backend services using Java and Spring Boot. Build REST APIs and optimize SQL queries. Deploy services using Docker.",
      },
      {
        title: "Software Developer",
        company: "JavaCorp",
        duration: "Jun 2020 - Dec 2021",
        description: "Developed backend applications using Java, Spring Boot, and PostgreSQL. Implemented authentication and authorization systems.",
      },
    ],
    certifications: ["Oracle Certified Professional: Java SE 11 Developer"],
    strength: "strong",
    targetJobs: [2],
  },
  {
    name: "Lisa Martinez",
    skills: ["Java", "Spring Boot", "MySQL", "REST APIs", "Docker", "Kubernetes", "Microservices"],
    experience: "5 years",
    education: "M.S. Software Engineering, University of Illinois, 2019",
    projects: [
      "Architected microservices platform serving 1M+ users using Spring Boot and Kubernetes",
      "Implemented event-driven system using RabbitMQ and Spring Boot",
    ],
    workExperience: [
      {
        title: "Senior Backend Developer",
        company: "CloudBackend Systems",
        duration: "Mar 2021 - Present",
        description: "Lead backend development using Java and Spring Boot. Design microservices architecture and REST APIs. Deploy to Kubernetes clusters.",
      },
      {
        title: "Backend Software Engineer",
        company: "DataFlow Technologies",
        duration: "Aug 2019 - Feb 2021",
        description: "Developed scalable backend services using Java, Spring Boot, and MySQL. Optimized database performance.",
      },
    ],
    strength: "strong",
    targetJobs: [2],
  },
  {
    name: "Robert Taylor",
    skills: ["Java", "Spring Boot", "PostgreSQL", "REST APIs", "Docker", "Git", "JUnit"],
    experience: "3 years",
    education: "B.S. Computer Engineering, Purdue University, 2021",
    projects: [
      "Built REST API backend for e-commerce platform using Spring Boot and PostgreSQL",
      "Developed authentication service with JWT using Java and Spring Security",
    ],
    workExperience: [
      {
        title: "Backend Developer",
        company: "JavaBackend Pro",
        duration: "Jul 2021 - Present",
        description: "Develop backend services using Java and Spring Boot. Implement REST APIs and work with PostgreSQL databases. Write unit tests using JUnit.",
      },
    ],
    strength: "strong",
    targetJobs: [2],
  },

  // Strong Frontend candidates (Job 3)
  {
    name: "Amanda White",
    skills: ["React", "JavaScript", "TypeScript", "CSS", "HTML", "Responsive Design", "Figma", "Git"],
    experience: "3 years",
    education: "B.A. Web Design, Rhode Island School of Design, 2021",
    projects: [
      "Built responsive e-commerce website with React and styled-components",
      "Developed design system components library used across 5 products",
    ],
    workExperience: [
      {
        title: "Frontend Developer",
        company: "UIDesign Studio",
        duration: "Feb 2022 - Present",
        description: "Build responsive web applications using React and TypeScript. Implement designs from Figma with pixel-perfect accuracy. Ensure cross-browser compatibility.",
      },
      {
        title: "Junior Frontend Developer",
        company: "WebCraft Inc",
        duration: "Jun 2021 - Jan 2022",
        description: "Developed frontend features using React and CSS. Collaborated with designers to implement user interfaces.",
      },
    ],
    strength: "strong",
    targetJobs: [3],
  },
  {
    name: "Kevin Patel",
    skills: ["React", "TypeScript", "Next.js", "CSS", "Tailwind", "JavaScript", "Accessibility", "Git"],
    experience: "3.5 years",
    education: "B.S. Computer Science, UC Berkeley, 2020",
    projects: [
      "Created accessible web application following WCAG guidelines using React and TypeScript",
      "Built marketing website with Next.js achieving 95+ Lighthouse score",
    ],
    workExperience: [
      {
        title: "Senior Frontend Developer",
        company: "Frontend Masters LLC",
        duration: "Jan 2022 - Present",
        description: "Lead frontend development using React, TypeScript, and Next.js. Focus on web accessibility and performance optimization. Mentor junior developers.",
      },
      {
        title: "Frontend Engineer",
        company: "WebApp Solutions",
        duration: "Aug 2020 - Dec 2021",
        description: "Developed responsive web applications using React and CSS. Implemented designs with attention to detail.",
      },
    ],
    certifications: ["IAAP Web Accessibility Specialist"],
    strength: "strong",
    targetJobs: [3],
  },
  {
    name: "Sophie Brown",
    skills: ["React", "JavaScript", "CSS", "Responsive Design", "Figma", "HTML5", "Git"],
    experience: "2.5 years",
    education: "B.S. Interactive Media, NYU, 2021",
    projects: [
      "Built portfolio website generator with customizable themes using React",
      "Developed responsive landing pages for marketing campaigns",
    ],
    workExperience: [
      {
        title: "Frontend Developer",
        company: "Creative Web Co",
        duration: "Jun 2021 - Present",
        description: "Create responsive web applications using React and modern CSS. Transform Figma designs into working interfaces. Focus on user experience.",
      },
    ],
    strength: "strong",
    targetJobs: [3],
  },

  // Strong Data Analyst candidates (Job 4)
  {
    name: "Alex Thompson",
    skills: ["Python", "SQL", "Excel", "Power BI", "pandas", "numpy", "Statistics", "Data Visualization"],
    experience: "3 years",
    education: "M.S. Data Analytics, Northwestern University, 2021",
    projects: [
      "Built automated reporting dashboard in Power BI for executive team",
      "Performed statistical analysis using Python and pandas for A/B testing",
    ],
    workExperience: [
      {
        title: "Data Analyst",
        company: "Analytics Corp",
        duration: "Jan 2022 - Present",
        description: "Analyze large datasets using SQL and Python. Create dashboards in Power BI for stakeholders. Build statistical models to support business decisions.",
      },
      {
        title: "Junior Data Analyst",
        company: "Data Insights Group",
        duration: "Jul 2021 - Dec 2021",
        description: "Extract and analyze data using SQL and Excel. Create visualizations and reports for management.",
      },
    ],
    certifications: ["Microsoft Certified: Data Analyst Associate"],
    strength: "strong",
    targetJobs: [4],
  },
  {
    name: "Maria Garcia",
    skills: ["SQL", "Python", "Tableau", "Excel", "pandas", "Statistics", "Data Analysis"],
    experience: "3 years",
    education: "B.S. Statistics, UC Davis, 2021",
    projects: [
      "Analyzed customer behavior data to identify churn patterns using Python and SQL",
      "Created executive dashboard in Tableau tracking key business metrics",
    ],
    workExperience: [
      {
        title: "Data Analyst",
        company: "Business Intelligence Inc",
        duration: "Mar 2021 - Present",
        description: "Write complex SQL queries to extract insights from large datasets. Build statistical models using Python. Present findings to stakeholders using Tableau.",
      },
    ],
    strength: "strong",
    targetJobs: [4],
  },
  {
    name: "Chris Lee",
    skills: ["Python", "SQL", "Power BI", "Excel", "pandas", "Data Visualization", "Statistical Analysis"],
    experience: "2 years",
    education: "M.S. Business Analytics, University of Michigan, 2022",
    projects: [
      "Built financial forecasting model using Python and statistical methods",
      "Analyzed sales data and created interactive Power BI dashboards",
    ],
    workExperience: [
      {
        title: "Data Analyst",
        company: "DataCo Analytics",
        duration: "Jun 2022 - Present",
        description: "Perform data analysis using SQL and Python. Create reports and dashboards in Power BI. Apply statistical methods to business problems.",
      },
    ],
    strength: "strong",
    targetJobs: [4],
  },

  // Medium strength candidates (partial matches)
  {
    name: "Daniel Wilson",
    skills: ["JavaScript", "HTML", "CSS", "jQuery", "PHP", "MySQL"],
    experience: "2 years",
    education: "B.S. Information Systems, Arizona State University, 2022",
    projects: [
      "Created WordPress plugins using PHP and JavaScript",
      "Built company website with HTML, CSS, and jQuery",
    ],
    workExperience: [
      {
        title: "Web Developer",
        company: "Small Business Web",
        duration: "Jan 2023 - Present",
        description: "Develop websites using HTML, CSS, JavaScript, and PHP. Maintain MySQL databases.",
      },
    ],
    strength: "medium",
    targetJobs: [0, 3],
  },
  {
    name: "Rachel Green",
    skills: ["Python", "Data Entry", "Excel", "Basic SQL"],
    experience: "1 year",
    education: "B.A. Business Administration, Boston University, 2023",
    projects: [
      "Created Excel macros for automating data entry tasks",
      "Analyzed survey data using Python and Excel",
    ],
    workExperience: [
      {
        title: "Data Assistant",
        company: "Corp Analytics",
        duration: "Jun 2023 - Present",
        description: "Perform data entry and basic analysis using Excel. Write simple SQL queries.",
      },
    ],
    strength: "medium",
    targetJobs: [4],
  },
  {
    name: "Tom Harris",
    skills: ["Java", "HTML", "CSS", "JavaScript", "Git"],
    experience: "1 year",
    education: "B.S. Computer Science, University of Florida, 2023",
    projects: [
      "Built simple web applications during university coursework",
      "Developed Java console applications for algorithms course",
    ],
    workExperience: [
      {
        title: "Junior Developer",
        company: "StartupTech",
        duration: "Jul 2023 - Present",
        description: "Learn and contribute to web development projects using Java and JavaScript.",
      },
    ],
    strength: "medium",
    targetJobs: [0, 2],
  },
  {
    name: "Nina Patel",
    skills: ["React", "HTML", "CSS", "Bootstrap", "Git"],
    experience: "1 year",
    education: "B.S. Web Development, Full Sail University, 2023",
    projects: [
      "Created personal portfolio using React and Bootstrap",
      "Built responsive landing pages with HTML and CSS",
    ],
    workExperience: [
      {
        title: "Frontend Intern",
        company: "WebDesign Co",
        duration: "May 2023 - Present",
        description: "Build web pages using React, HTML, and CSS. Learning modern frontend practices.",
      },
    ],
    strength: "medium",
    targetJobs: [3],
  },
  {
    name: "Mark Robinson",
    skills: ["Python", "Statistics", "R", "Excel"],
    experience: "2 years",
    education: "M.S. Statistics, Penn State, 2022",
    projects: [
      "Performed statistical analysis for research projects using R",
      "Analyzed experimental data using Python and matplotlib",
    ],
    workExperience: [
      {
        title: "Statistical Analyst",
        company: "Research Institute",
        duration: "Aug 2022 - Present",
        description: "Conduct statistical analysis using R and Python. Create reports in Excel.",
      },
    ],
    strength: "medium",
    targetJobs: [4],
  },
  {
    name: "Jessica Moore",
    skills: ["C++", "Python", "Algorithms", "Data Structures"],
    experience: "1 year",
    education: "B.S. Computer Science, Cornell University, 2023",
    projects: [
      "Implemented various data structures and algorithms in C++",
      "Built command-line tools using Python",
    ],
    workExperience: [
      {
        title: "Software Engineering Intern",
        company: "Tech Giant Inc",
        duration: "Jun 2023 - Present",
        description: "Learn software development practices. Work on internal tools using Python.",
      },
    ],
    strength: "medium",
    targetJobs: [1],
  },
  {
    name: "Brian Clark",
    skills: ["Node.js", "Express", "MongoDB", "Git"],
    experience: "1.5 years",
    education: "Bootcamp Graduate, General Assembly, 2022",
    projects: [
      "Built REST API for todo app using Node.js and Express",
      "Created simple CRUD application with MongoDB",
    ],
    workExperience: [
      {
        title: "Backend Developer",
        company: "StartupXYZ",
        duration: "Sep 2022 - Present",
        description: "Develop backend services using Node.js and Express. Work with MongoDB databases.",
      },
    ],
    strength: "medium",
    targetJobs: [0, 2],
  },
  {
    name: "Laura Adams",
    skills: ["Java", "Spring", "SQL", "Git"],
    experience: "2 years",
    education: "B.S. Computer Science, Penn State, 2022",
    projects: [
      "Built web application using Spring framework",
      "Created database-driven application with Java and SQL",
    ],
    workExperience: [
      {
        title: "Junior Java Developer",
        company: "JavaSoft Inc",
        duration: "Jul 2022 - Present",
        description: "Develop Java applications using Spring framework. Write SQL queries.",
      },
    ],
    strength: "medium",
    targetJobs: [2],
  },
  {
    name: "Steven Wright",
    skills: ["Angular", "TypeScript", "HTML", "CSS", "Git"],
    experience: "2 years",
    education: "B.S. Software Engineering, Iowa State, 2022",
    projects: [
      "Built single page application using Angular and TypeScript",
      "Created component library with Angular",
    ],
    workExperience: [
      {
        title: "Frontend Developer",
        company: "AngularCo",
        duration: "Jun 2022 - Present",
        description: "Develop web applications using Angular and TypeScript. Style interfaces with CSS.",
      },
    ],
    strength: "medium",
    targetJobs: [3],
  },
  {
    name: "Karen Scott",
    skills: ["SQL", "Excel", "Tableau", "Data Visualization"],
    experience: "2 years",
    education: "B.S. Business Analytics, Indiana University, 2022",
    projects: [
      "Created sales dashboards using Tableau",
      "Analyzed customer data using SQL and Excel",
    ],
    workExperience: [
      {
        title: "Business Analyst",
        company: "RetailCorp",
        duration: "Aug 2022 - Present",
        description: "Analyze business data using SQL and Excel. Create visualizations in Tableau.",
      },
    ],
    strength: "medium",
    targetJobs: [4],
  },

  // Weak matches (different skills or limited experience)
  {
    name: "Paul Mitchell",
    skills: ["C#", ".NET", "SQL Server", "Azure"],
    experience: "3 years",
    education: "B.S. Computer Science, University of Washington, 2021",
    projects: [
      "Built desktop applications using C# and .NET",
      "Developed Windows services with SQL Server backend",
    ],
    workExperience: [
      {
        title: "Software Developer",
        company: "WindowsSoft Corp",
        duration: "Jul 2021 - Present",
        description: "Develop applications using C#, .NET, and SQL Server. Deploy to Azure cloud.",
      },
    ],
    strength: "weak",
    targetJobs: [0, 2],
  },
  {
    name: "Sandra King",
    skills: ["Graphic Design", "Photoshop", "Illustrator", "HTML", "CSS"],
    experience: "2 years",
    education: "B.A. Graphic Design, Savannah College of Art and Design, 2022",
    projects: [
      "Designed marketing materials and brand identities",
      "Created website mockups in Photoshop",
    ],
    workExperience: [
      {
        title: "Graphic Designer",
        company: "Creative Agency",
        duration: "Jun 2022 - Present",
        description: "Design graphics and marketing materials. Some basic HTML and CSS for email templates.",
      },
    ],
    strength: "weak",
    targetJobs: [3],
  },
  {
    name: "George Hall",
    skills: ["Project Management", "Agile", "Jira", "Basic Python"],
    experience: "4 years",
    education: "B.A. Business Management, University of Virginia, 2020",
    projects: [
      "Managed software development projects using Agile methodologies",
      "Learned basic Python for data analysis",
    ],
    workExperience: [
      {
        title: "Project Manager",
        company: "TechPM Solutions",
        duration: "Jan 2021 - Present",
        description: "Manage software development teams. Coordinate sprints and releases using Jira.",
      },
    ],
    strength: "weak",
    targetJobs: [0, 1, 2, 3, 4],
  },
  {
    name: "Dorothy Lewis",
    skills: ["Quality Assurance", "Manual Testing", "Selenium", "Bug Tracking"],
    experience: "3 years",
    education: "B.S. Computer Science, Ohio State University, 2021",
    projects: [
      "Performed manual and automated testing for web applications",
      "Created test plans and documented bugs",
    ],
    workExperience: [
      {
        title: "QA Engineer",
        company: "TestingSoft Inc",
        duration: "Jul 2021 - Present",
        description: "Test software applications manually and with Selenium. Track bugs and work with developers.",
      },
    ],
    strength: "weak",
    targetJobs: [0, 2, 3],
  },
  {
    name: "Frank Turner",
    skills: ["WordPress", "HTML", "CSS", "PHP", "Content Management"],
    experience: "2 years",
    education: "Associate Degree, Web Design, Community College, 2022",
    projects: [
      "Built websites using WordPress and custom themes",
      "Customized WordPress plugins with PHP",
    ],
    workExperience: [
      {
        title: "WordPress Developer",
        company: "WebPress Co",
        duration: "Jun 2022 - Present",
        description: "Create and maintain WordPress websites. Customize themes and plugins.",
      },
    ],
    strength: "weak",
    targetJobs: [0, 3],
  },
  {
    name: "Betty Young",
    skills: ["Marketing", "Google Analytics", "Excel", "SEO"],
    experience: "3 years",
    education: "B.A. Marketing, Boston College, 2021",
    projects: [
      "Managed digital marketing campaigns and tracked performance",
      "Analyzed website traffic using Google Analytics",
    ],
    workExperience: [
      {
        title: "Digital Marketing Specialist",
        company: "Marketing Agency",
        duration: "Jul 2021 - Present",
        description: "Run marketing campaigns. Analyze data using Excel and Google Analytics.",
      },
    ],
    strength: "weak",
    targetJobs: [4],
  },
  {
    name: "Raymond Hill",
    skills: ["Swift", "iOS Development", "Xcode", "Mobile UI"],
    experience: "2 years",
    education: "B.S. Computer Science, UCLA, 2022",
    projects: [
      "Built iOS mobile applications using Swift and Xcode",
      "Published app to App Store with 1000+ downloads",
    ],
    workExperience: [
      {
        title: "iOS Developer",
        company: "MobileApp Studios",
        duration: "Jun 2022 - Present",
        description: "Develop iOS applications using Swift and Xcode. Design mobile user interfaces.",
      },
    ],
    strength: "weak",
    targetJobs: [0, 3],
  },
  {
    name: "Nancy Allen",
    skills: ["Technical Writing", "Documentation", "Markdown", "Git"],
    experience: "3 years",
    education: "B.A. English, Emory University, 2021",
    projects: [
      "Wrote API documentation and user guides for software products",
      "Created technical tutorials and knowledge base articles",
    ],
    workExperience: [
      {
        title: "Technical Writer",
        company: "SoftwareDocs Inc",
        duration: "Jul 2021 - Present",
        description: "Write technical documentation for software products. Use Git for version control.",
      },
    ],
    strength: "weak",
    targetJobs: [0, 2, 3],
  },
  {
    name: "Larry Baker",
    skills: ["DevOps", "Linux", "Docker", "CI/CD", "Bash"],
    experience: "3 years",
    education: "B.S. Information Technology, Virginia Tech, 2021",
    projects: [
      "Set up CI/CD pipelines using Jenkins and Docker",
      "Automated deployment processes with Bash scripts",
    ],
    workExperience: [
      {
        title: "DevOps Engineer",
        company: "CloudOps Inc",
        duration: "Jul 2021 - Present",
        description: "Manage infrastructure and deployments. Set up CI/CD pipelines using Docker.",
      },
    ],
    strength: "weak",
    targetJobs: [0, 2],
  },
  {
    name: "Sharon Nelson",
    skills: ["Database Administration", "PostgreSQL", "MySQL", "Backup", "Performance Tuning"],
    experience: "4 years",
    education: "B.S. Information Systems, Florida State, 2020",
    projects: [
      "Managed PostgreSQL databases for production applications",
      "Optimized database performance and implemented backup strategies",
    ],
    workExperience: [
      {
        title: "Database Administrator",
        company: "DataBase Corp",
        duration: "Jun 2020 - Present",
        description: "Administer PostgreSQL and MySQL databases. Optimize queries and manage backups.",
      },
    ],
    strength: "weak",
    targetJobs: [0, 2],
  },
];

// ---------------------------------------------------------------------------
// PDF Generation
// ---------------------------------------------------------------------------

async function generateResumePDF(candidate: CandidateProfile): Promise<Buffer> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([612, 792]); // Letter size
  const { height } = page.getSize();
  
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  
  let yPosition = height - 50;
  const leftMargin = 50;
  const lineHeight = 15;

  // Helper to add text
  const addText = (text: string, font: typeof fontBold | typeof fontRegular, size: number, color = rgb(0, 0, 0)) => {
    page.drawText(text, {
      x: leftMargin,
      y: yPosition,
      size,
      font,
      color,
    });
    yPosition -= size + 5;
  };

  const addLineBreak = () => {
    yPosition -= lineHeight;
  };

  // Name (Header)
  addText(candidate.name, fontBold, 24, rgb(0.1, 0.1, 0.4));
  addLineBreak();

  // Contact info
  const email = `${candidate.name.toLowerCase().replace(/ /g, ".")}@email.com`;
  addText(`Email: ${email} | Phone: (555) 123-4567`, fontRegular, 10);
  addLineBreak();

  // Education
  addText("EDUCATION", fontBold, 14, rgb(0.1, 0.1, 0.4));
  addText(candidate.education, fontRegular, 11);
  addLineBreak();

  // Skills
  addText("TECHNICAL SKILLS", fontBold, 14, rgb(0.1, 0.1, 0.4));
  addText(candidate.skills.join(", "), fontRegular, 11);
  addLineBreak();

  // Experience
  addText("WORK EXPERIENCE", fontBold, 14, rgb(0.1, 0.1, 0.4));
  for (const work of candidate.workExperience) {
    addText(`${work.title} - ${work.company}`, fontBold, 12);
    addText(work.duration, fontRegular, 10, rgb(0.3, 0.3, 0.3));
    addText(work.description, fontRegular, 10);
    addLineBreak();
  }

  // Projects
  if (candidate.projects.length > 0) {
    addText("PROJECTS", fontBold, 14, rgb(0.1, 0.1, 0.4));
    for (const project of candidate.projects) {
      addText(`• ${project}`, fontRegular, 10);
    }
    addLineBreak();
  }

  // Certifications
  if (candidate.certifications && candidate.certifications.length > 0) {
    addText("CERTIFICATIONS", fontBold, 14, rgb(0.1, 0.1, 0.4));
    for (const cert of candidate.certifications) {
      addText(`• ${cert}`, fontRegular, 10);
    }
  }

  return Buffer.from(await doc.save());
}

function candidateToResumeText(candidate: CandidateProfile): string {
  const parts: string[] = [];
  
  parts.push(`${candidate.name}\n`);
  parts.push(`Technical Skills: ${candidate.skills.join(", ")}\n`);
  parts.push(`\nEducation:\n${candidate.education}\n`);
  
  parts.push(`\nWork Experience:\n`);
  for (const work of candidate.workExperience) {
    parts.push(`${work.title} at ${work.company} (${work.duration})\n`);
    parts.push(`${work.description}\n`);
  }
  
  if (candidate.projects.length > 0) {
    parts.push(`\nProjects:\n`);
    for (const project of candidate.projects) {
      parts.push(`• ${project}\n`);
    }
  }
  
  if (candidate.certifications && candidate.certifications.length > 0) {
    parts.push(`\nCertifications:\n`);
    for (const cert of candidate.certifications) {
      parts.push(`• ${cert}\n`);
    }
  }
  
  return parts.join("");
}

// ---------------------------------------------------------------------------
// Idempotency checks
// ---------------------------------------------------------------------------

async function checkExistingDemoData(client: Client): Promise<{
  hasJobs: boolean;
  hasCandidates: boolean;
  existingJobIds: string[];
  existingCandidateIds: string[];
}> {
  // Check for jobs with demo tag
  const jobsResult = await client.query(
    "SELECT id FROM jobs WHERE description LIKE $1 LIMIT 1",
    [`%${DEMO_TAG}%`],
  );

  // Check for candidates with demo email pattern
  const candidatesResult = await client.query(
    "SELECT id FROM candidates WHERE email LIKE $1 LIMIT 1",
    [`${DEMO_CANDIDATE_EMAIL_PREFIX}%@${DEMO_CANDIDATE_DOMAIN}`],
  );

  return {
    hasJobs: jobsResult.rows.length > 0,
    hasCandidates: candidatesResult.rows.length > 0,
    existingJobIds: jobsResult.rows.map((r) => r.id),
    existingCandidateIds: candidatesResult.rows.map((r) => r.id),
  };
}

// ---------------------------------------------------------------------------
// Main seeding logic
// ---------------------------------------------------------------------------

async function seedProductionDemo(): Promise<void> {
  console.log("=".repeat(70));
  console.log("Production Demo Data Seeder");
  console.log("=".repeat(70));
  console.log();

  if (dryRun) {
    console.log("⚠️  DRY RUN MODE - No database writes will be performed\n");
  }

  // Safety check: require explicit confirmation for production
  const config = loadConfig();
  
  // Validate database URL is set
  if (!config.databaseUrl || config.databaseUrl.trim() === "") {
    console.error("❌ ERROR: DATABASE_URL is not set!");
    console.error("   Please configure DATABASE_URL environment variable.");
    process.exit(1);
  }

  const isProbablyProduction =
    config.databaseUrl.includes("supabase") ||
    config.databaseUrl.includes("amazonaws.com") ||
    config.databaseUrl.includes("neon.tech") ||
    config.databaseUrl.includes("vercel") ||
    config.databaseUrl.includes("planetscale") ||
    (!config.databaseUrl.includes("localhost") && !config.databaseUrl.includes("127.0.0.1"));

  if (isProbablyProduction && !confirmProduction && !dryRun) {
    console.error("❌ ERROR: Production database detected!");
    console.error("   Database: " + config.databaseUrl.replace(/:[^:@]+@/, ":***@")); // Mask password
    console.error();
    console.error("   This script requires explicit confirmation to write to production.");
    console.error("   Usage: node db/seed-production-demo.ts --confirm-production");
    console.error();
    console.error("   Or run in dry-run mode to see what would be created:");
    console.error("   node db/seed-production-demo.ts --dry-run");
    console.error();
    console.error("   IMPORTANT: Ensure you have the correct TARGET_COMPANY_ID configured");
    console.error("   before running against production.");
    process.exit(1);
  }

  if (confirmProduction && !dryRun) {
    console.log("⚠️  PRODUCTION MODE - Writes will be made to production database");
    console.log("   Database: " + config.databaseUrl.replace(/:[^:@]+@/, ":***@"));
    console.log();
  }

  const client = new Client({ connectionString: config.databaseUrl });
  await client.connect();

  try {
    // Check for existing demo data
    const existing = await checkExistingDemoData(client);

    if (existing.hasJobs || existing.hasCandidates) {
      console.log("⚠️  Existing demo data detected:");
      if (existing.hasJobs) {
        console.log(`   - Found ${existing.existingJobIds.length} demo job(s)`);
      }
      if (existing.hasCandidates) {
        console.log(`   - Found ${existing.existingCandidateIds.length} demo candidate(s)`);
      }
      console.log("   This script is idempotent and will skip existing records.\n");
    }

    // Determine target company
    let companyId: string;
    let companyName: string;

    // db/setup-demo.ts passes the demo company through DEMO_COMPANY_ID.
    const targetCompanyId = process.env.DEMO_COMPANY_ID || TARGET_COMPANY_ID;
    if (targetCompanyId) {
      // Explicit company ID provided - validate it exists and has recruiters
      const companyResult = await client.query<{ id: string; name: string }>(
        "SELECT id, name FROM companies WHERE id = $1",
        [targetCompanyId],
      );

      if (companyResult.rows.length === 0) {
        console.error("❌ ERROR: Configured TARGET_COMPANY_ID not found!");
        console.error(`   Company ID: ${targetCompanyId}`);
        process.exit(1);
      }

      companyId = companyResult.rows[0].id;
      companyName = companyResult.rows[0].name;

      // Validate by name if provided
      if (TARGET_COMPANY_NAME && companyName !== TARGET_COMPANY_NAME) {
        console.error("❌ ERROR: Company name mismatch!");
        console.error(`   Expected: ${TARGET_COMPANY_NAME}`);
        console.error(`   Found: ${companyName}`);
        process.exit(1);
      }

      // Verify this company has at least one recruiter
      const recruiterCheck = await client.query<{ count: string }>(
        "SELECT COUNT(*) as count FROM users WHERE company_id = $1 AND role = 'recruiter'",
        [companyId],
      );

      const recruiterCount = parseInt(recruiterCheck.rows[0].count, 10);
      if (recruiterCount === 0) {
        console.error("❌ ERROR: Target company has no recruiters!");
        console.error(`   Company: ${companyName} (${companyId})`);
        console.error("   Please ensure the company has at least one recruiter account.");
        process.exit(1);
      }

      console.log(`✓ Using configured company: ${companyName} (${companyId})`);
      console.log(`✓ Found ${recruiterCount} recruiter(s) for this company\n`);
    } else {
      // No explicit company - warn and auto-select for local dev only
      if (isProbablyProduction && !dryRun) {
        console.error("❌ ERROR: TARGET_COMPANY_ID not configured for production!");
        console.error("   For production use, explicitly set TARGET_COMPANY_ID in the script.");
        console.error("   This prevents accidentally seeding data to the wrong company.");
        process.exit(1);
      }

      console.log("⚠️  No TARGET_COMPANY_ID configured - auto-selecting company\n");

      const companyResult = await client.query<{ id: string; name: string }>(
        `SELECT c.id, c.name
         FROM companies c
         JOIN users u ON u.company_id = c.id
         WHERE u.role = 'recruiter'
         ORDER BY c.created_at
         LIMIT 1`,
      );

      if (companyResult.rows.length === 0) {
        console.error("❌ ERROR: No company with a recruiter found!");
        console.error("   Please run the standard seed script first (make seed)");
        console.error("   Or configure TARGET_COMPANY_ID to target a specific company.");
        process.exit(1);
      }

      companyId = companyResult.rows[0].id;
      companyName = companyResult.rows[0].name;

      const recruiterCheck = await client.query<{ count: string }>(
        "SELECT COUNT(*) as count FROM users WHERE company_id = $1 AND role = 'recruiter'",
        [companyId],
      );

      console.log(`✓ Auto-selected company: ${companyName} (${companyId})`);
      console.log(`✓ Found ${recruiterCheck.rows[0].count} recruiter(s) for this company\n`);
    }

    // Create PDF output directory
    if (!dryRun) {
      await mkdir(PDF_OUTPUT_DIR, { recursive: true });
      console.log(`✓ Created PDF output directory: ${PDF_OUTPUT_DIR}\n`);
    }

    // Begin transaction for all inserts
    if (!dryRun) {
      await client.query("BEGIN");
      console.log("✓ Transaction started\n");
    }

    try {
      // Seed jobs
      console.log(`Creating ${DEMO_JOBS.length} demo jobs...`);
      const jobIds: string[] = [];

    for (const jobData of DEMO_JOBS) {
      // Add demo tag to description for idempotency
      const descriptionWithTag = `${jobData.description}\n\n<!-- ${DEMO_TAG} -->`;

      if (dryRun) {
        console.log(`  [DRY RUN] Would create job: ${jobData.title}`);
        jobIds.push(`dry-run-job-${jobIds.length}`);
      } else {
        // Check if this job already exists (by title and company)
        const existingJob = await client.query(
          "SELECT id FROM jobs WHERE title = $1 AND company_id = $2",
          [jobData.title, companyId],
        );

        if (existingJob.rows.length > 0) {
          console.log(`  ⊘ Skipped (exists): ${jobData.title}`);
          jobIds.push(existingJob.rows[0].id);
        } else {
          const result = await client.query<{ id: string }>(
            `INSERT INTO jobs (company_id, title, description, status, headcount)
             VALUES ($1, $2, $3, $4, $5)
             RETURNING id`,
            [companyId, jobData.title, descriptionWithTag, jobData.status, jobData.headcount],
          );
          jobIds.push(result.rows[0].id);
          console.log(`  ✓ Created: ${jobData.title}`);
        }
      }
    }

    console.log();

    // Seed candidates and generate PDFs
    console.log(`Creating ${DEMO_CANDIDATES.length} demo candidates with PDF resumes...`);
    const candidateIds: string[] = [];

    for (let i = 0; i < DEMO_CANDIDATES.length; i++) {
      const candidate = DEMO_CANDIDATES[i];
      const email = `${DEMO_CANDIDATE_EMAIL_PREFIX}${i + 1}@${DEMO_CANDIDATE_DOMAIN}`;
      const resumeText = candidateToResumeText(candidate);

      if (dryRun) {
        console.log(`  [DRY RUN] Would create candidate: ${candidate.name}`);
        candidateIds.push(`dry-run-candidate-${i}`);
      } else {
        // Check if candidate exists
        const existingCandidate = await client.query(
          "SELECT id FROM candidates WHERE email = $1",
          [email],
        );

        if (existingCandidate.rows.length > 0) {
          console.log(`  ⊘ Skipped (exists): ${candidate.name}`);
          candidateIds.push(existingCandidate.rows[0].id);
        } else {
          // Generate PDF for documentation/reference only
          // Note: The application does not currently support persistent PDF storage.
          // PDFs are generated locally but not uploaded to production.
          // The ranking system uses resume_text, not PDFs.
          const pdfBuffer = await generateResumePDF(candidate);
          const pdfPath = join(PDF_OUTPUT_DIR, `${email.replace("@", "_at_")}.pdf`);
          await writeFile(pdfPath, pdfBuffer);

          // Insert candidate with resume_text only
          // resume_uri is not set because there's no persistent storage mechanism
          const result = await client.query<{ id: string }>(
            `INSERT INTO candidates (company_id, name, email, resume_text)
             VALUES ($1, $2, $3, $4)
             RETURNING id`,
            [companyId, candidate.name, email, resumeText],
          );
          candidateIds.push(result.rows[0].id);
          console.log(`  ✓ Created: ${candidate.name} (PDF saved locally: ${pdfPath})`);
        }
      }
    }

    console.log();

    // Create applications
    console.log(`Creating applications...`);
    let applicationsCreated = 0;
    let applicationsSkipped = 0;

    for (let i = 0; i < DEMO_CANDIDATES.length; i++) {
      const candidate = DEMO_CANDIDATES[i];
      const candidateId = candidateIds[i];

      // Apply to target jobs
      const targetJobIndices = candidate.targetJobs;
      for (const jobIndex of targetJobIndices) {
        if (jobIndex >= jobIds.length) continue;

        const jobId = jobIds[jobIndex];

        if (dryRun) {
          console.log(`  [DRY RUN] Would create application: ${candidate.name} → ${DEMO_JOBS[jobIndex].title}`);
          applicationsCreated++;
        } else {
          // Check if application exists
          const existingApp = await client.query(
            "SELECT id FROM applications WHERE candidate_id = $1 AND job_id = $2",
            [candidateId, jobId],
          );

          if (existingApp.rows.length > 0) {
            applicationsSkipped++;
          } else {
            await client.query(
              `INSERT INTO applications (company_id, candidate_id, job_id, stage)
               VALUES ($1, $2, $3, 'applied')`,
              [companyId, candidateId, jobId],
            );
            applicationsCreated++;
          }
        }
      }
    }

    if (!dryRun) {
      console.log(`  ✓ Created: ${applicationsCreated} applications`);
      if (applicationsSkipped > 0) {
        console.log(`  ⊘ Skipped: ${applicationsSkipped} existing applications`);
      }
    } else {
      console.log(`  [DRY RUN] Would create: ${applicationsCreated} applications`);
    }

      // Commit transaction
      if (!dryRun) {
        await client.query("COMMIT");
        console.log("\n✓ Transaction committed successfully\n");
      }

      console.log("=".repeat(70));
      console.log("Summary");
      console.log("=".repeat(70));
      console.log(`Jobs: ${jobIds.length}`);
      console.log(`Candidates: ${candidateIds.length}`);
      console.log(`Applications: ${applicationsCreated}`);
      console.log(`PDF Resumes (local): ${PDF_OUTPUT_DIR}/`);
      console.log();
      console.log("Note: PDFs are generated locally for reference only.");
      console.log("The application uses resume_text for ranking, not PDF files.");
      console.log("To add PDF support, integrate persistent storage (S3, etc.).");
      console.log();

      if (dryRun) {
        console.log("✓ Dry run completed successfully. No database changes were made.");
      } else {
        console.log("✓ Production demo data seeded successfully!");
      }
    } catch (error) {
      // Rollback transaction on error
      if (!dryRun) {
        await client.query("ROLLBACK");
        console.error("\n❌ Transaction rolled back due to error\n");
      }
      throw error;
    }
  } finally {
    await client.end();
  }
}

// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------

seedProductionDemo().catch((err: unknown) => {
  console.error("❌ Seeding failed:");
  console.error(err);
  process.exit(1);
});
