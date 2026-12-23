// ===== MULTILINGUAL TRANSLATIONS =====
// Supported languages: English (en), Azerbaijani (az), Turkish (tr), German (de)

const translations = {
    en: {
        // Language names
        languageName: "English",

        // Header
        header: {
            title: "Virtual Laboratory",
            subtitle: "Interactive scientific experiments and simulations for hands-on learning",
            nav: {
                home: "Home",
                about: "About"
            },
            stats: {
                labs: "Experiments",
                simulations: "Simulations"
            }
        },

        // Hero Section
        hero: {
            title: "Welcome to Your Learning Space",
            description: "Explore scientific concepts through interactive experiments and simulations designed for educational excellence."
        },

        // Section Titles
        sections: {
            virtualLabs: "Virtual Experiments",
            simulations: "Simulations"
        },

        // Lab Cards
        labs: {
            spectrophotometry: {
                title: "Spectrophotometry: Blue Dye Analysis",
                description: "Determine the concentration of blue dye in a sports drink using spectrophotometry techniques. Learn about Beer's Law and calibration curves.",
                tags: ["Spectrophotometry", "Chemistry", "Analytical"]
            },
            dnamicroarray: {
                title: "DNA Microarray",
                description: "Explore gene expression analysis using DNA microarray technology. Understand how genetic information is analyzed and interpreted.",
                tags: ["Genetics", "Molecular Biology", "DNA"]
            },
            copperinbrass: {
                title: "Copper in Brass Analysis",
                description: "Determine the amount of copper in a brass sample using spectrophotometric methods. Apply quantitative analysis techniques.",
                tags: ["Spectrophotometry", "Chemistry", "Metals"]
            },
            labstudio: {
                title: "Lab Studio",
                description: "Author chemistry process maps and run the same structured definitions in a student-facing virtual lab simulator.",
                tags: ["Lab Authoring", "Chemistry", "Simulation"]
            },
            elisaassay: {
                title: "ELISA Assay",
                description: "Perform an enzyme-linked immunosorbent assay to detect and quantify antigen using serial dilution, antibody binding, color development, and patient analysis.",
                tags: ["ELISA", "Immunology", "Biotechnology"]
            },
            nuclearchemistry: {
                title: "Nuclear Chemistry Game",
                description: "Interactive simulation exploring nuclear reactions, radioactive decay, and nuclear chemistry principles through engaging gameplay.",
                tags: ["Nuclear Chemistry", "Physics", "Game"]
            },
            labsafety: {
                title: "Mission: Impossible - Lab Safety Protocol",
                description: "Accept your mission and navigate through 10 high-stakes laboratory scenarios. Master critical safety protocols in this immersive spy-themed training simulation with realistic animations.",
                tags: ["Lab Safety", "Training", "Interactive"]
            },
            gaslaws: {
                title: "Gas Laws Simulation",
                description: "Explore the fundamental gas laws through interactive simulations. Investigate relationships between pressure, volume, temperature, and amount of gas in real-time experiments.",
                tags: ["Gas Laws", "Chemistry", "Physics"]
            },
            moletycoon: {
                title: "MoleTycoon",
                description: "Run a Texas chemistry lab in 3D. Take client jobs, build each recipe from moles and grams, watch the reaction run, and light up ten stoichiometry skills.",
                tags: ["Game", "Stoichiometry", "Chemistry", "Tycoon"]
            },
            thermodynamics: {
                title: "Thermodynamics Escape Lab",
                description: "Locked inside Dr. Kelvin's lab. The security system obeys laws of thermodynamics — master all 4 laws of thermodynamics to find the one way out.",
                tags: ["Thermodynamics", "Escape Lab", "Chemistry"]
            },
            solubilitycurves: {
                title: "Solubility Curves Interactive Lab",
                description: "Investigate how temperature changes the solubility of salts and gases. Analyze real KNO₃, NaCl, and O₂ curve data with interactive graphing and a dynamic beaker model.",
                tags: ["Solubility", "Chemistry", "Data Analysis"]
            },
            pharmacogenomics: {
                title: "Thiopurines & TPMT Pharmacogenomics Lab",
                description: "Follow a full pharmacogenomics pipeline from clinical intake to DNA variant analysis, protein impact, and personalized azathioprine dosing decisions.",
                tags: ["Pharmacogenomics", "Genetics", "Personalized Medicine"]
            },
            virusdefenselab: {
                title: "Virus vs Body Defense Lab",
                description: "Interactive immune-response simulation showing viral entry, host-cell rupture, phagocyte cleanup, and adaptive response. Made by Said Jivishov.",
                tags: ["Immunology", "Biology", "Interactive", "Made by Said Jivishov"]
            },
            acidbasesolutions: {
                title: "3D Acid-Base Solutions",
                description: "Explore pH, equilibrium, conductivity, and particle-level behavior in a 3D acid-base lab with draggable measurement tools.",
                tags: ["Acids & Bases", "pH", "Equilibrium", "3D"]
            }
        },

        // Buttons
        buttons: {
            launchLab: "Launch Experiment",
            launchSimulation: "Launch Simulation",
            launchV2: "Launch v2 (New)",
            launchV1: "Launch v1 (Classic)",
            backToLabs: "Back to Virtual Experiments",
            connectLinkedIn: "Connect on LinkedIn"
        },

        // Footer
        footer: {
            copyright: "Virtual Laboratory · An ongoing educational project",
            license: "Released under the",
            mitLicense: "MIT License",
            links: {
                home: "Home",
                about: "About",
                github: "GitHub"
            }
        },

        // About Page
        about: {
            pageTitle: "About Virtual Laboratory",
            sections: {
                overview: {
                    title: "Project Overview",
                    content: "Virtual Laboratory is an open-source educational project that leverages modern AI capabilities to create interactive science simulations and virtual lab experiments. The project aims to make quality science education accessible to students worldwide, regardless of their access to physical laboratory facilities."
                },
                vision: {
                    title: "The Vision",
                    content1: "Virtual experiments serve as pre-lab activities, similar to how flight simulators prepare pilots before actual flights. Each simulation guides users through every procedural step required in real laboratory settings, building confidence and understanding before hands-on work.",
                    content2: "By providing virtual access to laboratory experiences, this project reaches communities where well-equipped lab facilities may not be available, ensuring all students can experience the complete experimental process."
                },
                development: {
                    title: "Development Journey",
                    content: "The Virtual Laboratory project went live in 2025, following several years of development and refinement since the popularization of large language models in 2023. The journey involved numerous trials and iterations to harness AI coding capabilities effectively for educational purposes."
                },
                technical: {
                    title: "Technical Approach",
                    content: "All experiments and simulations are built using HTML, CSS, and JavaScript exclusively. This deliberate choice ensures:",
                    list: [
                        "Easy deployment by educators worldwide",
                        "No complex dependencies or installation requirements",
                        "Compatibility with any modern web browser",
                        "Transparency through open-source code",
                        "Straightforward customization and adaptation"
                    ]
                },
                classroom: {
                    title: "Classroom Integration",
                    content: "These virtual experiments are actively used in real classroom environments with Dr. Jivishov's students. Effective lesson plans and teaching guides will be added to the project in the near future, providing educators with comprehensive resources for classroom implementation."
                },
                multilingual: {
                    title: "Multilingual Accessibility",
                    content: "To maximize the project's positive impact, interfaces and procedures are being translated into various languages. This commitment to multilingual support ensures that language barriers don't prevent students from accessing quality science education."
                },
                author: {
                    title: "About the Author",
                    content1: "Dr. Emil Jivishov is the creator and lead developer of the Virtual Laboratory project. As an educator and researcher, Dr. Jivishov combines pedagogical expertise with modern technology to create effective learning tools that serve students across diverse educational contexts.",
                    content2: "The project represents Dr. Jivishov's commitment to democratizing science education and ensuring that all students, regardless of location or resources, have access to meaningful laboratory experiences."
                },
                opensource: {
                    title: "Open Source & Collaboration",
                    content1: "Virtual Laboratory is an open-source project, welcoming contributions and feedback from educators, developers, and students worldwide. All code is freely available for educational use, modification, and distribution.",
                    content2: "The project is released under the MIT License, which means you are free to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the software. The only requirement is that the original copyright notice and license notice be included in all copies or substantial portions of the software.",
                    content3: "View the source code and contribute on",
                    githubLink: "GitHub"
                },
                future: {
                    title: "Future Development",
                    content: "This is an ongoing project with continuous updates and new additions. Planned enhancements include:",
                    list: [
                        "Additional virtual laboratory experiments",
                        "Comprehensive lesson plans and teaching guides",
                        "Expanded language support",
                        "Assessment and progress tracking features",
                        "Community-contributed experiments and simulations"
                    ]
                },
                contact: {
                    title: "Get in Touch",
                    content: "Feedback, suggestions, and collaboration inquiries are welcome. Dr. Jivishov can be reached via LinkedIn:",
                    disclaimer: "All feedback and suggestions will be carefully considered within the available capacity and scope of the project."
                }
            }
        }
    },

    az: {
        // Language names
        languageName: "Azərbaycan",

        // Header
        header: {
            title: "Virtual Laboratoriya",
            subtitle: "Praktik öyrənmə üçün interaktiv elmi təcrübələr və simulyasiyalar",
            nav: {
                home: "Ana səhifə",
                about: "Haqqında"
            },
            stats: {
                labs: "Təcrübə",
                simulations: "Simulyasiya"
            }
        },

        // Hero Section
        hero: {
            title: "Öyrənmə Məkanınıza Xoş Gəlmisiniz",
            description: "Təhsil mükəmməlliyi üçün hazırlanmış interaktiv simulyasiyalar vasitəsilə elmi konsepsiyaları kəşf edin."
        },

        // Section Titles
        sections: {
            virtualLabs: "Virtual Təcrübələr",
            simulations: "Simulyasiyalar"
        },

        // Lab Cards
        labs: {
            spectrophotometry: {
                title: "Spektrofotometriya: Mavi Boya Analizi",
                description: "Spektrofotometriya üsullarından istifadə edərək idman içkisindəki mavi boyanın konsentrasiyasını müəyyən edin. Beer qanunu və kalibrasiya əyriləri haqqında öyrənin.",
                tags: ["Spektrofotometriya", "Kimya", "Analitik"]
            },
            dnamicroarray: {
                title: "DNT Mikroarray",
                description: "DNT mikroarray texnologiyasından istifadə edərək gen ifadəsinin analizini araşdırın. Genetik məlumatların necə analiz və şərh edildiyini başa düşün.",
                tags: ["Genetika", "Molekulyar Biologiya", "DNT"]
            },
            copperinbrass: {
                title: "Bürüncdə Mis Analizi",
                description: "Spektrofotometrik üsullardan istifadə edərək bürünc nümunəsindəki mis miqdarını müəyyən edin. Kəmiyyət analizi üsullarını tətbiq edin.",
                tags: ["Spektrofotometriya", "Kimya", "Metallar"]
            },
            labstudio: {
                title: "Laboratoriya Studiyası",
                description: "Kimya proses xəritələri yaradın və eyni strukturlaşdırılmış tərifləri tələbə yönümlü virtual laboratoriya simulyatorunda işə salın.",
                tags: ["Laboratoriya Müəllifliyi", "Kimya", "Simulyasiya"]
            },
            elisaassay: {
                title: "ELISA Assay",
                description: "Ardıcıl durulaşdırma, anticisimlərin bağlanması, rəngin inkişafı və pasiyent analizindən istifadə edərək fermentlə əlaqəli immunosorbent analizi aparın.",
                tags: ["ELISA", "İmmunologiya", "Biotexnologiya"]
            },
            nuclearchemistry: {
                title: "Nüvə Kimyası Oyunu",
                description: "Maraqlı oyun vasitəsilə nüvə reaksiyalarını, radioaktiv parçalanmanı və nüvə kimyası prinsiplərini araşdıran interaktiv simulyasiya.",
                tags: ["Nüvə Kimyası", "Fizika", "Oyun"]
            },
            labsafety: {
                title: "Mümkünsüz Missiya - Laboratoriya Təhlükəsizliyi",
                description: "Missiyanızı qəbul edin və 10 yüksək riskli laboratoriya ssenarisindən keçin. Real animasiyalarla təchiz edilmiş casus mövzulu təlim simulyasiyasında kritik təhlükəsizlik protokollarına yiyələnin.",
                tags: ["Laboratoriya Təhlükəsizliyi", "Təlim", "İnteraktiv"]
            },
            gaslaws: {
                title: "Qaz Qanunları Simulyasiyası",
                description: "İnteraktiv simulyasiyalar vasitəsilə əsas qaz qanunlarını kəşf edin. Real vaxt təcrübələrində təzyiq, həcm, temperatur və qaz miqdarı arasındakı əlaqələri araşdırın.",
                tags: ["Qaz Qanunları", "Kimya", "Fizika"]
            },
            moletycoon: {
                title: "MoleTycoon",
                description: "Texasdakı kimya laboratoriyasını 3D-də idarə edin. Müştəri sifarişlərini götürün, hər resepti mol və qramlarla qurun, reaksiyanın gedişini izləyin və on stexiometriya bacarığının işıqlarını yandırın.",
                tags: ["Oyun", "Stexiometriya", "Kimya", "Tycoon"]
            },
            thermodynamics: {
                title: "Termodinamika Laboratoriyası Kvest Oyunu",
                description: "Doktor Kelvinin laboratoriyasında baglı qalmısınız. Təhlükəsizlik sistemi termodinamika qanunları əsasında işləyir — çıxmaq üçün termodinamikanın 4 qanununu tətbiq edin.",
                tags: ["Termodinamika", "Laboratoriyadan Qaçış", "Kimya", "Fizika", "Kvest oyunu" ]
            },
            solubilitycurves: {
                title: "Həllolma Əyriləri İnteraktiv Laboratoriyası",
                description: "Temperaturun duzların və qazların həllolmasına təsirini araşdırın. KNO₃, NaCl və O₂ üçün real əyri məlumatlarını interaktiv qrafik və dinamik beker modeli ilə təhlil edin.",
                tags: ["Həllolma", "Kimya", "Məlumat Təhlili"]
            },
            pharmacogenomics: {
                title: "Tiopurinlər və TPMT Farmakogenomika Laboratoriyası",
                description: "Klinik qəbuldan başlayaraq DNT variant analizi, zülal təsiri və fərdiləşdirilmiş azatioprin dozasına qədər tam farmakogenomika prosesini keçin.",
                tags: ["Farmakogenomika", "Genetika", "Fərdiləşdirilmiş Tibb"]
            },
            virusdefenselab: {
                title: "Virus və Bədən Müdafiəsi Laboratoriyası",
                description: "Virusun daxil olmasından başlayaraq hüceyrə partlaması, faqosit təmizlənməsi və adaptiv immun cavaba qədər bütün mərhələləri göstərən interaktiv simulyasiya. Said Jivishov tərəfindən hazırlanıb.",
                tags: ["İmmunologiya", "Biologiya", "İnteraktiv", "Said Jivishov"]
            },
            acidbasesolutions: {
                title: "3D Turşu-Qələvi Məhlulları",
                description: "pH, tarazlıq, keçiricilik və hissəcik səviyyəsində davranışı sürüklənə bilən ölçmə alətləri olan 3D turşu-qələvi laboratoriyasında araşdırın.",
                tags: ["Turşular və Qələvilər", "pH", "Tarazlıq", "3D"]
            }
        },

        // Buttons
        buttons: {
            launchLab: "Təcrübəyə Başla",
            launchSimulation: "Simulyasiyanı Aç",
            launchV2: "v2-ni Aç (Yeni)",
            launchV1: "v1-i Aç (Klassik)",
            backToLabs: "Virtual Təcrübələrə Qayıt",
            connectLinkedIn: "LinkedIn-də Əlaqə"
        },

        // Footer
        footer: {
            copyright: "Virtual Laboratoriya · Davam edən təhsil layihəsi",
            license: "Buraxılıb",
            mitLicense: "MIT Lisenziyası",
            links: {
                home: "Ana səhifə",
                about: "Haqqında",
                github: "GitHub"
            }
        },

        // About Page
        about: {
            pageTitle: "Virtual Laboratoriya Haqqında",
            sections: {
                overview: {
                    title: "Layihəyə Ümumi Baxış",
                    content: "Virtual Laboratoriya interaktiv elmi simulyasiyalar və virtual laboratoriya təcrübələri yaratmaq üçün müasir süni intellekt imkanlarından istifadə edən açıq mənbəli təhsil layihəsidir. Layihənin məqsədi fiziki laboratoriya imkanlarından asılı olmayaraq, dünya miqyasında tələbələr üçün keyfiyyətli təhsili əlçatan etməkdir."
                },
                vision: {
                    title: "Viziya",
                    content1: "Virtual təcrübələr uçuş simulyatorlarının pilotları real uçuşlardan əvvəl hazırlaması kimi, təcrübə öncəsi fəaliyyətlər kimi xidmət edir. Hər bir simulyasiya istifadəçiləri real laboratoriya şəraitində tələb olunan bütün prosedur addımları ilə tanış edir və praktik işdən əvvəl inam və başa düşmə formalaşdırır.",
                    content2: "Laboratoriya təcrübələrinə virtual giriş təmin etməklə, bu layihə yaxşı təchiz olunmuş laboratoriya imkanlarının olmadığı icmalara çatır və bütün tələbələrin tam eksperimental prosesdən keçməsini təmin edir."
                },
                development: {
                    title: "İnkişaf Yolu",
                    content: "Virtual Laboratoriya layihəsi 2025-ci ildə istifadəyə verilmişdir. Bu, 2023-cü ildə böyük dil modellərinin populyarlaşmasından sonra bir neçə illik inkişaf və təkmilləşdirmə işinin nəticəsidir. Bu yol təhsil məqsədləri üçün süni intellekt kodlaşdırma imkanlarından effektiv istifadə etmək üçün çoxsaylı sınaq və iterasiyaları əhatə etmişdir."
                },
                technical: {
                    title: "Texniki Yanaşma",
                    content: "Bütün təcrübələr və simulyasiyalar yalnız HTML, CSS və JavaScript istifadə edilərək qurulmuşdur. Bu məqsədyönlü seçim aşağıdakıları təmin edir:",
                    list: [
                        "Dünya miqyasında müəllimlər tərəfindən asan yerləşdirilmə",
                        "Mürəkkəb asılılıqlar və ya quraşdırma tələbləri yoxdur",
                        "Hər hansı müasir veb brauzer ilə uyğunluq",
                        "Açıq mənbəli kod vasitəsilə şəffaflıq",
                        "Sadə fərdiləşdirmə və uyğunlaşdırma"
                    ]
                },
                classroom: {
                    title: "Sinif İnteqrasiyası",
                    content: "Bu virtual təcrübələr Dr. Civişovun tələbələri ilə real sinif mühitlərində aktiv şəkildə istifadə olunur. Yaxın gələcəkdə layihəyə effektiv dərs planları və tədris təlimatları əlavə olunacaq ki, bu da müəllimlərə sinif tətbiqi üçün hərtərəfli resurslar təqdim edəcək."
                },
                multilingual: {
                    title: "Çoxdilli Əlçatanlıq",
                    content: "Layihənin müsbət təsirini maksimuma çatdırmaq üçün interfeyslər və prosedurlar müxtəlif dillərə tərcümə olunur. Çoxdilli dəstəyə olan bu öhdəlik dil maneələrinin tələbələrin keyfiyyətli təhsilə çıxışına mane olmamasını təmin edir."
                },
                author: {
                    title: "Müəllif Haqqında",
                    content1: "Dr. Emil Civişov Virtual Laboratoriya layihəsinin yaradıcısı və aparıcı tərtibatçısıdır. Pedaqoq və tədqiqatçı kimi Dr. Civişov müxtəlif təhsil kontekstlərində tələbələrə xidmət edən effektiv öyrənmə vasitələri yaratmaq üçün pedaqoji təcrübəni müasir texnologiya ilə birləşdirir.",
                    content2: "Layihə Dr. Civişovun elm təhsilini demokratikləşdirmək və yerdən və resurslardan asılı olmayaraq bütün tələbələrin mənalı laboratoriya təcrübələrinə çıxışını təmin etmək öhdəliyini əks etdirir."
                },
                opensource: {
                    title: "Açıq Mənbə və Əməkdaşlıq",
                    content1: "Virtual Laboratoriya dünya miqyasında müəllimlər, tərtibatçılar və tələbələrdən töhfələr və rəylər gözləyən açıq mənbəli layihədir. Bütün kod təhsil məqsədləri, dəyişdirilmə və yayılma üçün sərbəst əlçatandır.",
                    content2: "Layihə MIT Lisenziyası altında buraxılmışdır, bu o deməkdir ki, proqram təminatını istifadə etmək, kopyalamaq, dəyişdirmək, birləşdirmək, nəşr etmək, yaymaq, sublisenziya vermək və/və ya satmaqda sərbəstsiniz. Yeganə tələb orijinal müəllif hüquqları bildirişinin və lisenziya bildirişinin bütün nüsxələrdə və ya proqram təminatının əhəmiyyətli hissələrində daxil edilməsidir.",
                    content3: "Mənbə kodunu görün və töhfə verin",
                    githubLink: "GitHub"
                },
                future: {
                    title: "Gələcək İnkişaf",
                    content: "Bu, davamlı yeniləmələr və yeni əlavələrlə davam edən layihədir. Planlaşdırılan təkmilləşdirmələr bunları əhatə edir:",
                    list: [
                        "Əlavə virtual laboratoriya təcrübələri",
                        "Hərtərəfli dərs planları və tədris təlimatları",
                        "Genişləndirilmiş dil dəstəyi",
                        "Qiymətləndirmə və irəliləyiş izləmə xüsusiyyətləri",
                        "İcma tərəfindən töhfə verilən təcrübələr və simulyasiyalar"
                    ]
                },
                contact: {
                    title: "Əlaqə",
                    content: "Rəylər, təkliflər və əməkdaşlıq sorğuları xoş qarşılanır. Dr. Civişov ilə LinkedIn vasitəsilə əlaqə saxlaya bilərsiniz:",
                    disclaimer: "Bütün rəy və təkliflər layihənin mövcud imkanları və əhatə dairəsi çərçivəsində diqqətlə nəzərdən keçiriləcək."
                }
            }
        }
    },

    tr: {
        // Language names
        languageName: "Türkçe",

        // Header
        header: {
            title: "Sanal Laboratuvar",
            subtitle: "Uygulamalı öğrenme için interaktif bilimsel deneyler ve simülasyonlar",
            nav: {
                home: "Ana Sayfa",
                about: "Hakkında"
            },
            stats: {
                labs: "Deney",
                simulations: "Simülasyon"
            }
        },

        // Hero Section
        hero: {
            title: "Öğrenme Alanınıza Hoş Geldiniz",
            description: "Eğitim mükemmelliği için tasarlanmış interaktif simülasyonlar aracılığıyla bilimsel kavramları keşfedin."
        },

        // Section Titles
        sections: {
            virtualLabs: "Sanal Deneyler",
            simulations: "Simülasyonlar"
        },

        // Lab Cards
        labs: {
            spectrophotometry: {
                title: "Spektrofotometri: Mavi Boya Analizi",
                description: "Spektrofotometri teknikleri kullanarak spor içeceğindeki mavi boyanın konsantrasyonunu belirleyin. Beer Yasası ve kalibrasyon eğrileri hakkında bilgi edinin.",
                tags: ["Spektrofotometri", "Kimya", "Analitik"]
            },
            dnamicroarray: {
                title: "DNA Mikroarray",
                description: "DNA mikroarray teknolojisi kullanarak gen ifadesi analizini keşfedin. Genetik bilgilerin nasıl analiz edildiğini ve yorumlandığını anlayın.",
                tags: ["Genetik", "Moleküler Biyoloji", "DNA"]
            },
            copperinbrass: {
                title: "Pirincte Bakır Analizi",
                description: "Spektrofotometrik yöntemler kullanarak bir pirinç numunesindeki bakır miktarını belirleyin. Nicel analiz tekniklerini uygulayın.",
                tags: ["Spektrofotometri", "Kimya", "Metaller"]
            },
            labstudio: {
                title: "Laboratuvar Stüdyosu",
                description: "Kimya süreç haritaları oluşturun ve aynı yapılandırılmış tanımları öğrenciye yönelik sanal laboratuvar simülatöründe çalıştırın.",
                tags: ["Laboratuvar Yazarlığı", "Kimya", "Simülasyon"]
            },
            elisaassay: {
                title: "ELISA Assay",
                description: "Seri seyreltme, antikor bağlanması, renk gelişimi ve hasta analizi adımlarını kullanarak antijeni tespit edip miktarını belirleyin.",
                tags: ["ELISA", "İmmünoloji", "Biyoteknoloji"]
            },
            nuclearchemistry: {
                title: "Nükleer Kimya Oyunu",
                description: "İlgi çekici oyun içeriği ile nükleer reaksiyonları, radyoaktif bozunmayı ve nükleer kimya ilkelerini keşfeden interaktif simülasyon.",
                tags: ["Nükleer Kimya", "Fizik", "Kimya", "Oyun"]
            },
            labsafety: {
                title: "Görevimiz Tehlike - Laboratuvar Güvenlik Protokolü",
                description: "Görevinizi kabul edin ve 10 yüksek riskli laboratuvar senaryosunda ilerleyin. Gerçekçi animasyonlarla donatılmış casus temalı eğitim simülasyonunda kritik güvenlik protokollerinde uzmanlaşın.",
                tags: ["Laboratuvar Güvenliği", "Eğitim", "İnteraktif"]
            },
            gaslaws: {
                title: "Gaz Yasaları Simülasyonu",
                description: "İnteraktif simülasyonlarla temel gaz yasalarını keşfedin. Basınç, hacim, sıcaklık ve gaz miktarı arasındaki ilişkileri gerçek zamanlı deneylerde inceleyin.",
                tags: ["Gaz Yasaları", "Kimya", "Fizik"]
            },
            moletycoon: {
                title: "MoleTycoon",
                description: "Teksas'taki bir kimya laboratuvarını 3B olarak yönetin. Müşteri işlerini alın, her reçeteyi mol ve gramla kurun, reaksiyonu izleyin ve on stokiyometri becerisinin ışıklarını yakın.",
                tags: ["Oyun", "Stokiyometri", "Kimya", "Tycoon"]
            },
            thermodynamics: {
                title: "Termodinamik: Esaretin Bedeli",
                description: "Dr. Kelvin'in laboratuvarında hapsedildiniz. Güvenlik sistemi termodinamik kanunları ile çalışıyor — kaçmak için termodinamiğin 4 yasasını uygulayın.",
                tags: ["Termodinamik", "Labdan kaçış", "Kimya"]
            },
            solubilitycurves: {
                title: "Çözünürlük Eğrileri Etkileşimli Laboratuvarı",
                description: "Sıcaklığın tuz ve gaz çözünürlüğünü nasıl değiştirdiğini inceleyin. KNO₃, NaCl ve O₂ için gerçek eğri verilerini etkileşimli grafik ve dinamik beher modeliyle analiz edin.",
                tags: ["Çözünürlük", "Kimya", "Veri Analizi"]
            },
            pharmacogenomics: {
                title: "Tiyopürinler ve TPMT Farmakogenomik Laboratuvarı",
                description: "Klinik değerlendirmeden DNA varyant analizine, protein etkisine ve kişiselleştirilmiş azatioprin doz kararlarına kadar tam farmakogenomik süreci izleyin.",
                tags: ["Farmakogenomik", "Genetik", "Kişiselleştirilmiş Tıp"]
            },
            virusdefenselab: {
                title: "Virüs ve Vücut Savunma Laboratuvarı",
                description: "Viral giriş, konak hücre parçalanması, fagosit temizliği ve adaptif yanıtı adım adım gösteren etkileşimli bağışıklık simülasyonu. Said Jivishov tarafından yapıldı.",
                tags: ["İmmünoloji", "Biyoloji", "Etkileşimli", "Said Jivishov"]
            },
            acidbasesolutions: {
                title: "3B Asit-Baz Çözeltileri",
                description: "Sürüklenebilir ölçüm araçlarıyla 3B asit-baz laboratuvarında pH, denge, iletkenlik ve parçacık düzeyindeki davranışı keşfedin.",
                tags: ["Asitler ve Bazlar", "pH", "Denge", "3B"]
            }
        },

        // Buttons
        buttons: {
            launchLab: "Deneyi Başlat",
            launchSimulation: "Simülasyonu Başlat",
            launchV2: "v2'yi Başlat (Yeni)",
            launchV1: "v1'i Başlat (Klasik)",
            backToLabs: "Sanal Deneylere Dön",
            connectLinkedIn: "LinkedIn'de Bağlan"
        },

        // Footer
        footer: {
            copyright: "Sanal Laboratuvar · Devam eden eğitim projesi",
            license: "Yayınlandı",
            mitLicense: "MIT Lisansı",
            links: {
                home: "Ana Sayfa",
                about: "Hakkında",
                github: "GitHub"
            }
        },

        // About Page
        about: {
            pageTitle: "Sanal Laboratuvar Hakkında",
            sections: {
                overview: {
                    title: "Proje Genel Bakış",
                    content: "Sanal Laboratuvar, interaktif bilim simülasyonları ve sanal laboratuvar deneyleri oluşturmak için modern yapay zeka yeteneklerinden yararlanan açık kaynaklı bir eğitim projesidir. Proje, fiziksel laboratuvar olanaklarına erişimlerinden bağımsız olarak, dünya çapındaki öğrencilere kaliteli fen eğitimini erişilebilir kılmayı amaçlamaktadır."
                },
                vision: {
                    title: "Vizyon",
                    content1: "Sanal deneyler, uçuş simülatörlerinin pilotları gerçek uçuşlardan önce hazırlaması gibi, laboratuvar öncesi aktiviteler olarak hizmet eder. Her simülasyon, kullanıcıları gerçek laboratuvar ortamlarında gereken her prosedür adımı konusunda bilgilendirir ve uygulamalı çalışmadan önce güven ve anlayış oluşturur.",
                    content2: "Laboratuvar deneyimlerine sanal erişim sağlayarak, bu proje iyi donanımlı laboratuvar tesislerinin bulunmadığı topluluklara ulaşır ve tüm öğrencilerin tam deneysel süreci deneyimlemesini sağlar."
                },
                development: {
                    title: "Geliştirme Yolculuğu",
                    content: "Sanal Laboratuvar projesi 2025 yılında yayına girdi. Bu, 2023'te büyük dil modellerinin popülerleşmesinden bu yana birkaç yıllık geliştirme ve iyileştirme çalışmasının sonucudur. Yolculuk, eğitim amaçları için yapay zeka kodlama yeteneklerini etkili bir şekilde kullanmak için sayısız deneme ve iterasyonu içermiştir."
                },
                technical: {
                    title: "Teknik Yaklaşım",
                    content: "Tüm deneyler ve simülasyonlar yalnızca HTML, CSS ve JavaScript kullanılarak oluşturulmuştur. Bu kasıtlı seçim şunları sağlar:",
                    list: [
                        "Dünya çapında eğitimciler tarafından kolay dağıtım",
                        "Karmaşık bağımlılıklar veya kurulum gereksinimleri yok",
                        "Herhangi bir modern web tarayıcısı ile uyumluluk",
                        "Açık kaynak kod aracılığıyla şeffaflık",
                        "Basit özelleştirme ve uyarlama"
                    ]
                },
                classroom: {
                    title: "Sınıf Entegrasyonu",
                    content: "Bu sanal deneyler, Dr. Civişov'un öğrencileriyle gerçek sınıf ortamlarında aktif olarak kullanılmaktadır. Yakın gelecekte projeye etkili ders planları ve öğretim kılavuzları eklenecek ve eğitimcilere sınıf uygulaması için kapsamlı kaynaklar sağlanacaktır."
                },
                multilingual: {
                    title: "Çok Dilli Erişilebilirlik",
                    content: "Projenin olumlu etkisini en üst düzeye çıkarmak için arayüzler ve prosedürler çeşitli dillere çevrilmektedir. Çok dilli desteğe olan bu bağlılık, dil engellerinin öğrencilerin kaliteli fen eğitimine erişimini engellemememesini sağlar."
                },
                author: {
                    title: "Yazar Hakkında",
                    content1: "Dr. Emil Civişov, Sanal Laboratuvar projesinin yaratıcısı ve baş geliştiricisidir. Bir eğitimci ve araştırmacı olarak Dr. Civişov, çeşitli eğitim bağlamlarında öğrencilere hizmet eden etkili öğrenme araçları oluşturmak için pedagojik uzmanlığı modern teknolojiyle birleştirir.",
                    content2: "Proje, Dr. Civişov'un fen eğitimini demokratikleştirme ve konum veya kaynaklardan bağımsız olarak tüm öğrencilerin anlamlı laboratuvar deneyimlerine erişmesini sağlama taahhüdünü temsil eder."
                },
                opensource: {
                    title: "Açık Kaynak ve İşbirliği",
                    content1: "Sanal Laboratuvar, dünya çapındaki eğitimcilerden, geliştiricilerden ve öğrencilerden katkı ve geri bildirimleri memnuniyetle karşılayan açık kaynaklı bir projedir. Tüm kod, eğitim kullanımı, değiştirme ve dağıtım için serbestçe kullanılabilir.",
                    content2: "Proje MIT Lisansı altında yayınlanmıştır, bu da yazılımı kullanma, kopyalama, değiştirme, birleştirme, yayınlama, dağıtma, alt lisans verme ve/veya satma konusunda özgür olduğunuz anlamına gelir. Tek gereksinim, orijinal telif hakkı bildiriminin ve lisans bildiriminin tüm kopyalara veya yazılımın önemli bölümlerine dahil edilmesidir.",
                    content3: "Kaynak kodunu görüntüleyin ve katkıda bulunun",
                    githubLink: "GitHub"
                },
                future: {
                    title: "Gelecek Geliştirmeler",
                    content: "Bu, sürekli güncellemeler ve yeni eklemelerle devam eden bir projedir. Planlanan iyileştirmeler şunları içerir:",
                    list: [
                        "Ek sanal laboratuvar deneyleri",
                        "Kapsamlı ders planları ve öğretim kılavuzları",
                        "Genişletilmiş dil desteği",
                        "Değerlendirme ve ilerleme takip özellikleri",
                        "Topluluk katkılı deneyler ve simülasyonlar"
                    ]
                },
                contact: {
                    title: "İletişime Geçin",
                    content: "Geri bildirimler, öneriler ve işbirliği talepleri memnuniyetle karşılanır. Dr. Civişov'a LinkedIn üzerinden ulaşılabilir:",
                    disclaimer: "Tüm geri bildirimler ve öneriler, projenin mevcut kapasitesi ve kapsamı dahilinde dikkatlice değerlendirilecektir."
                }
            }
        }
    },

    de: {
        // Language names
        languageName: "Deutsch",

        // Header
        header: {
            title: "Virtuelles Labor",
            subtitle: "Interaktive wissenschaftliche Experimente und Simulationen für praktisches Lernen",
            nav: {
                home: "Startseite",
                about: "Über uns"
            },
            stats: {
                labs: "Experimente",
                simulations: "Simulationen"
            }
        },

        // Hero Section
        hero: {
            title: "Willkommen in Ihrem Lernraum",
            description: "Erkunden Sie wissenschaftliche Konzepte durch interaktive Simulationen, die für exzellente Bildung entwickelt wurden."
        },

        // Section Titles
        sections: {
            virtualLabs: "Virtuelle Experimente",
            simulations: "Simulationen"
        },

        // Lab Cards
        labs: {
            spectrophotometry: {
                title: "Spektrophotometrie: Blaue Farbstoffanalyse",
                description: "Bestimmen Sie die Konzentration des blauen Farbstoffs in einem Sportgetränk mit spektrophotometrischen Techniken. Lernen Sie über das Beer-Gesetz und Kalibrierungskurven.",
                tags: ["Spektrophotometrie", "Chemie", "Analytisch"]
            },
            dnamicroarray: {
                title: "DNA-Mikroarray",
                description: "Erkunden Sie die Genexpressionsanalyse mit DNA-Mikroarray-Technologie. Verstehen Sie, wie genetische Informationen analysiert und interpretiert werden.",
                tags: ["Genetik", "Molekularbiologie", "DNA"]
            },
            copperinbrass: {
                title: "Kupfer in Messing-Analyse",
                description: "Bestimmen Sie die Kupfermenge in einer Messingprobe mit spektrophotometrischen Methoden. Wenden Sie quantitative Analysetechniken an.",
                tags: ["Spektrophotometrie", "Chemie", "Metalle"]
            },
            labstudio: {
                title: "Lab Studio",
                description: "Erstellen Sie Chemie-Prozesskarten und führen Sie dieselben strukturierten Definitionen in einem virtuellen Labor für Lernende aus.",
                tags: ["Laborerstellung", "Chemie", "Simulation"]
            },
            elisaassay: {
                title: "ELISA Assay",
                description: "Führen Sie einen enzymgekoppelten Immunosorbent-Test durch, um Antigen mit serieller Verdünnung, Antikörperbindung, Farbreaktion und Patientenanalyse nachzuweisen und zu quantifizieren.",
                tags: ["ELISA", "Immunologie", "Biotechnologie"]
            },
            nuclearchemistry: {
                title: "Kernchemie-Spiel",
                description: "Interaktive Simulation zur Erkundung von Kernreaktionen, radioaktivem Zerfall und Kernchemieprinzipien durch fesselndes Gameplay.",
                tags: ["Kernchemie", "Physik", "Spiel"]
            },
            labsafety: {
                title: "Mission: Impossible - Labor-Sicherheitsprotokoll",
                description: "Akzeptieren Sie Ihre Mission und navigieren Sie durch 10 hochriskante Laboratoriumsszenarien. Meistern Sie kritische Sicherheitsprotokolle in dieser immersiven Spionage-Trainingssimulation mit realistischen Animationen.",
                tags: ["Laborsicherheit", "Training", "Interaktiv"]
            },
            gaslaws: {
                title: "Gasgesetze-Simulation",
                description: "Erkunden Sie die grundlegenden Gasgesetze durch interaktive Simulationen. Untersuchen Sie Beziehungen zwischen Druck, Volumen, Temperatur und Gasmenge in Echtzeit-Experimenten.",
                tags: ["Gasgesetze", "Chemie", "Physik"]
            },
            moletycoon: {
                title: "MoleTycoon",
                description: "Leiten Sie ein Chemielabor in Texas in 3D. Übernehmen Sie Kundenaufträge, berechnen Sie jede Rezeptur aus Mol und Gramm, beobachten Sie die Reaktion und bringen Sie zehn Stöchiometrie-Fähigkeiten zum Leuchten.",
                tags: ["Spiel", "Stöchiometrie", "Chemie", "Tycoon"]
            },
            thermodynamics: {
                title: "Thermodynamik: Flucht aus dem Labor",
                description: "Sie sind in Dr. Kelvins Labor eingesperrt. Das Sicherheitssystem basiert auf den Gesetzen der Thermodynamik — wenden Sie alle 4 Gesetze an, um den einzigen Ausweg zu finden.",
                tags: ["Thermodynamik", "Laborflucht", "Chemie"]
            },
            solubilitycurves: {
                title: "Interaktives Labor zu Löslichkeitskurven",
                description: "Untersuchen Sie, wie die Temperatur die Löslichkeit von Salzen und Gasen verändert. Analysieren Sie reale Kurvendaten für KNO₃, NaCl und O₂ mit interaktivem Diagramm und dynamischem Bechermodell.",
                tags: ["Löslichkeit", "Chemie", "Datenanalyse"]
            },
            pharmacogenomics: {
                title: "Thiopurine & TPMT Pharmakogenomik-Labor",
                description: "Verfolgen Sie die vollständige pharmakogenomische Pipeline von der klinischen Aufnahme über die DNA-Variantenanalyse bis zur Proteinwirkung und personalisierten Azathioprin-Dosierung.",
                tags: ["Pharmakogenomik", "Genetik", "Personalisierte Medizin"]
            },
            virusdefenselab: {
                title: "Virus-gegen-Körperabwehr-Labor",
                description: "Interaktive Immunsimulation mit viralem Eintritt, Wirtszell-Lyse, Phagozyten-Aufräumphase und adaptiver Antwort. Erstellt von Said Jivishov.",
                tags: ["Immunologie", "Biologie", "Interaktiv", "Said Jivishov"]
            },
            acidbasesolutions: {
                title: "3D-Säure-Base-Lösungen",
                description: "Erkunden Sie pH-Wert, Gleichgewicht, Leitfähigkeit und Teilchenverhalten in einem 3D-Säure-Base-Labor mit ziehbaren Messwerkzeugen.",
                tags: ["Säuren & Basen", "pH", "Gleichgewicht", "3D"]
            }

        },

        // Buttons
        buttons: {
            launchLab: "Experiment Starten",
            launchSimulation: "Simulation Starten",
            launchV2: "v2 Starten (Neu)",
            launchV1: "v1 Starten (Klassisch)",
            backToLabs: "Zurück zu Virtuellen Experimenten",
            connectLinkedIn: "Auf LinkedIn Verbinden"
        },

        // Footer
        footer: {
            copyright: "Virtuelles Labor · Ein laufendes Bildungsprojekt",
            license: "Veröffentlicht unter",
            mitLicense: "MIT-Lizenz",
            links: {
                home: "Startseite",
                about: "Über uns",
                github: "GitHub"
            }
        },

        // About Page
        about: {
            pageTitle: "Über das Virtuelle Labor",
            sections: {
                overview: {
                    title: "Projektübersicht",
                    content: "Virtuelles Labor ist ein Open-Source-Bildungsprojekt, das moderne KI-Fähigkeiten nutzt, um interaktive wissenschaftliche Simulationen und virtuelle Laborexperimente zu erstellen. Das Projekt zielt darauf ab, qualitativ hochwertige naturwissenschaftliche Bildung für Studenten weltweit zugänglich zu machen, unabhängig von ihrem Zugang zu physischen Laboreinrichtungen."
                },
                vision: {
                    title: "Die Vision",
                    content1: "Virtuelle Experimente dienen als Vorlaboraktivitäten, ähnlich wie Flugsimulatoren Piloten vor echten Flügen vorbereiten. Jede Simulation führt Benutzer durch jeden verfahrenstechnischen Schritt, der in echten Laborumgebungen erforderlich ist, und baut Vertrauen und Verständnis vor der praktischen Arbeit auf.",
                    content2: "Durch die Bereitstellung virtuellen Zugangs zu Laborerfahrungen erreicht dieses Projekt Gemeinschaften, in denen gut ausgestattete Laboreinrichtungen möglicherweise nicht verfügbar sind, und stellt sicher, dass alle Studenten den vollständigen experimentellen Prozess erleben können."
                },
                development: {
                    title: "Entwicklungsreise",
                    content: "Das Virtuelle Labor-Projekt ging 2025 online, nach mehrjähriger Entwicklung und Verfeinerung seit der Popularisierung großer Sprachmodelle im Jahr 2023. Die Reise umfasste zahlreiche Versuche und Iterationen, um KI-Codierungsfähigkeiten effektiv für Bildungszwecke zu nutzen."
                },
                technical: {
                    title: "Technischer Ansatz",
                    content: "Alle Experimente und Simulationen werden ausschließlich mit HTML, CSS und JavaScript erstellt. Diese bewusste Entscheidung gewährleistet:",
                    list: [
                        "Einfache Bereitstellung durch Pädagogen weltweit",
                        "Keine komplexen Abhängigkeiten oder Installationsanforderungen",
                        "Kompatibilität mit jedem modernen Webbrowser",
                        "Transparenz durch Open-Source-Code",
                        "Unkomplizierte Anpassung und Adaptation"
                    ]
                },
                classroom: {
                    title: "Klassenraum-Integration",
                    content: "Diese virtuellen Experimente werden aktiv in echten Klassenraumumgebungen mit Dr. Jivishov's Studenten eingesetzt. Effektive Unterrichtspläne und Lehranleitungen werden dem Projekt in naher Zukunft hinzugefügt, um Pädagogen umfassende Ressourcen für die Klassenraumimplementierung bereitzustellen."
                },
                multilingual: {
                    title: "Mehrsprachige Zugänglichkeit",
                    content: "Um die positive Wirkung des Projekts zu maximieren, werden Schnittstellen und Verfahren in verschiedene Sprachen übersetzt. Dieses Engagement für mehrsprachige Unterstützung stellt sicher, dass Sprachbarrieren Studenten nicht daran hindern, auf qualitativ hochwertige naturwissenschaftliche Bildung zuzugreifen."
                },
                author: {
                    title: "Über den Autor",
                    content1: "Dr. Emil Jivishov ist der Schöpfer und leitende Entwickler des Virtuellen Labor-Projekts. Als Pädagoge und Forscher kombiniert Dr. Jivishov pädagogische Expertise mit moderner Technologie, um effektive Lernwerkzeuge zu schaffen, die Studenten in verschiedenen Bildungskontexten dienen.",
                    content2: "Das Projekt repräsentiert Dr. Jivishov's Engagement für die Demokratisierung der naturwissenschaftlichen Bildung und die Sicherstellung, dass alle Studenten, unabhängig von Standort oder Ressourcen, Zugang zu bedeutungsvollen Laborerfahrungen haben."
                },
                opensource: {
                    title: "Open Source & Zusammenarbeit",
                    content1: "Virtuelles Labor ist ein Open-Source-Projekt, das Beiträge und Feedback von Pädagogen, Entwicklern und Studenten weltweit willkommen heißt. Der gesamte Code ist frei verfügbar für Bildungszwecke, Modifikation und Verbreitung.",
                    content2: "Das Projekt wird unter der MIT-Lizenz veröffentlicht, was bedeutet, dass Sie frei sind, die Software zu verwenden, zu kopieren, zu modifizieren, zusammenzuführen, zu veröffentlichen, zu verteilen, unterzulizenzieren und/oder zu verkaufen. Die einzige Anforderung besteht darin, dass der ursprüngliche Urheberrechtshinweis und der Lizenzhinweis in allen Kopien oder wesentlichen Teilen der Software enthalten sein müssen.",
                    content3: "Quellcode anzeigen und beitragen auf",
                    githubLink: "GitHub"
                },
                future: {
                    title: "Zukünftige Entwicklung",
                    content: "Dies ist ein laufendes Projekt mit kontinuierlichen Updates und neuen Ergänzungen. Geplante Verbesserungen umfassen:",
                    list: [
                        "Zusätzliche virtuelle Laborexperimente",
                        "Umfassende Unterrichtspläne und Lehranleitungen",
                        "Erweiterte Sprachunterstützung",
                        "Bewertungs- und Fortschrittsverfolgungsfunktionen",
                        "Von der Community beigesteuerte Experimente und Simulationen"
                    ]
                },
                contact: {
                    title: "Kontakt",
                    content: "Feedback, Vorschläge und Zusammenarbeitsanfragen sind willkommen. Dr. Jivishov kann über LinkedIn erreicht werden:",
                    disclaimer: "Alle Rückmeldungen und Vorschläge werden im Rahmen der verfügbaren Kapazität und des Umfangs des Projekts sorgfältig berücksichtigt."
                }
            }
        }
    }
};
