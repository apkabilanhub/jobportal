const rows = [
  ['Infosys', 'Information Technology', 1981, 'infosys.com', 'Bengaluru', 'Karnataka', 'India', 'Infosys provides digital services and consulting, including cloud, data, engineering, and business transformation.'],
  ['Tata Consultancy Services', 'Information Technology', 1968, 'tcs.com', 'Mumbai', 'Maharashtra', 'India', 'Tata Consultancy Services provides IT services, consulting, and business solutions to organizations worldwide.'],
  ['Wipro', 'Information Technology', 1945, 'wipro.com', 'Bengaluru', 'Karnataka', 'India', 'Wipro is a technology services and consulting company offering digital, cloud, engineering, and business process services.'],
  ['HCLTech', 'Information Technology', 1976, 'hcltech.com', 'Noida', 'Uttar Pradesh', 'India', 'HCLTech provides IT services, engineering, software, and digital transformation solutions.'],
  ['Zoho Corporation', 'Software', 1996, 'zoho.com', 'Chennai', 'Tamil Nadu', 'India', 'Zoho Corporation develops cloud-based business software for sales, finance, collaboration, and productivity.'],
  ['HDFC Bank', 'Banking', 1994, 'hdfcbank.com', 'Mumbai', 'Maharashtra', 'India', 'HDFC Bank is an Indian private-sector bank offering retail, wholesale, and digital banking services.'],
  ['ICICI Bank', 'Banking', 1994, 'icicibank.com', 'Mumbai', 'Maharashtra', 'India', 'ICICI Bank is an Indian private-sector bank providing retail, corporate, and digital financial services.'],
  ['Axis Bank', 'Banking', 1993, 'axisbank.com', 'Mumbai', 'Maharashtra', 'India', 'Axis Bank is an Indian private-sector bank serving retail, corporate, and small-business customers.'],
  ['Bharti Airtel', 'Telecommunications', 1995, 'airtel.in', 'New Delhi', 'Delhi', 'India', 'Bharti Airtel provides mobile, broadband, and enterprise telecommunications services.'],
  ['IndiGo', 'Airlines', 2006, 'goindigo.in', 'Gurugram', 'Haryana', 'India', 'IndiGo is an Indian airline operating domestic and international passenger flights.'],
  ['Zomato', 'Food Technology', 2008, 'zomato.com', 'Gurugram', 'Haryana', 'India', 'Zomato operates a restaurant discovery and food-ordering platform with related delivery services.'],
  ['Swiggy', 'Food Technology', 2014, 'swiggy.com', 'Bengaluru', 'Karnataka', 'India', 'Swiggy operates an on-demand platform for food delivery and convenience services.'],
  ['Tech Mahindra', 'Information Technology', 1986, 'techmahindra.com', 'Pune', 'Maharashtra', 'India', 'Tech Mahindra provides technology consulting and digital transformation services.'],
  ['LTIMindtree', 'Information Technology', 2022, 'ltimindtree.com', 'Mumbai', 'Maharashtra', 'India', 'LTIMindtree, branded as LTM, delivers technology consulting and digital solutions across industries.'],
  ['Persistent Systems', 'Information Technology', 1990, 'persistent.com', 'Pune', 'Maharashtra', 'India', 'Persistent Systems builds software products and provides digital engineering services.'],
  ['Mphasis', 'Information Technology', 1998, 'mphasis.com', 'Bengaluru', 'Karnataka', 'India', 'Mphasis provides IT services and business process solutions, including cloud and application services.'],
  ['Coforge', 'Information Technology', 1992, 'coforge.com', 'Noida', 'Uttar Pradesh', 'India', 'Coforge provides digital services and technology solutions for business and government clients.'],
  ['Oracle', 'Software', 1977, 'oracle.com', 'Austin', 'Texas', 'United States', 'Oracle develops database, cloud infrastructure, and enterprise software products.'],
  ['Microsoft', 'Software', 1975, 'microsoft.com', 'Redmond', 'Washington', 'United States', 'Microsoft develops software, cloud services, devices, and productivity products.'],
  ['Google', 'Internet and Software', 1998, 'google.com', 'Mountain View', 'California', 'United States', 'Google provides internet search, advertising, cloud, and consumer technology services.'],
  ['Amazon', 'E-commerce and Cloud Computing', 1994, 'amazon.com', 'Seattle', 'Washington', 'United States', 'Amazon operates online retail and cloud computing businesses, alongside other digital services.'],
  ['Apple', 'Consumer Electronics', 1976, 'apple.com', 'Cupertino', 'California', 'United States', 'Apple designs consumer devices, software, and digital services.'],
  ['Meta Platforms', 'Internet and Software', 2004, 'about.meta.com', 'Menlo Park', 'California', 'United States', 'Meta develops social networking, messaging, advertising, and virtual reality products.'],
  ['Adobe', 'Software', 1982, 'adobe.com', 'San Jose', 'California', 'United States', 'Adobe develops creative, document, and digital experience software.'],
  ['IBM', 'Information Technology', 1911, 'ibm.com', 'Armonk', 'New York', 'United States', 'IBM provides hybrid cloud, AI, consulting, and enterprise technology products.'],
  ['Salesforce', 'Software', 1999, 'salesforce.com', 'San Francisco', 'California', 'United States', 'Salesforce provides cloud software for customer relationship management and business operations.'],
  ['SAP', 'Enterprise Software', 1972, 'sap.com', 'Walldorf', 'Baden-Württemberg', 'Germany', 'SAP develops enterprise software for finance, supply chains, human resources, and operations.'],
  ['Accenture', 'Professional Services', 1989, 'accenture.com', 'Dublin', 'Leinster', 'Ireland', 'Accenture provides consulting, technology, and business operations services.'],
  ['Capgemini', 'Professional Services', 1967, 'capgemini.com', 'Paris', 'Île-de-France', 'France', 'Capgemini provides consulting, technology, and engineering services.'],
  ['Cognizant', 'Information Technology', 1994, 'cognizant.com', 'Teaneck', 'New Jersey', 'United States', 'Cognizant provides IT consulting and technology services to businesses.'],
  ['Deloitte', 'Professional Services', 1845, 'deloitte.com', 'London', 'England', 'United Kingdom', 'Deloitte provides audit, consulting, tax, risk, and financial advisory services.'],
  ['EY', 'Professional Services', 1989, 'ey.com', 'London', 'England', 'United Kingdom', 'EY provides assurance, consulting, tax, and strategy services.'],
  ['KPMG', 'Professional Services', 1987, 'kpmg.com', 'Amstelveen', 'North Holland', 'Netherlands', 'KPMG provides audit, tax, and advisory services through its member firms.'],
  ['PwC', 'Professional Services', 1998, 'pwc.com', 'London', 'England', 'United Kingdom', 'PwC provides assurance, consulting, tax, and business advisory services.'],
  ['NVIDIA', 'Semiconductors', 1993, 'nvidia.com', 'Santa Clara', 'California', 'United States', 'NVIDIA designs graphics processors, computing platforms, and AI infrastructure.'],
  ['Intel', 'Semiconductors', 1968, 'intel.com', 'Santa Clara', 'California', 'United States', 'Intel designs and manufactures processors and other semiconductor products.'],
  ['AMD', 'Semiconductors', 1969, 'amd.com', 'Santa Clara', 'California', 'United States', 'AMD develops processors, graphics products, and adaptive computing technologies.'],
  ['Cisco', 'Networking', 1984, 'cisco.com', 'San Jose', 'California', 'United States', 'Cisco develops networking, security, collaboration, and cloud infrastructure technology.'],
  ['Qualcomm', 'Semiconductors', 1985, 'qualcomm.com', 'San Diego', 'California', 'United States', 'Qualcomm develops wireless communications technology, processors, and connected-device products.'],
  ['Samsung Electronics', 'Consumer Electronics', 1969, 'samsung.com', 'Suwon', 'Gyeonggi-do', 'South Korea', 'Samsung Electronics makes consumer electronics, mobile devices, displays, and semiconductors.'],
  ['Sony', 'Consumer Electronics and Entertainment', 1946, 'sony.com', 'Tokyo', 'Tokyo', 'Japan', 'Sony operates electronics, entertainment, gaming, and financial services businesses.'],
  ['Dell Technologies', 'Information Technology', 1984, 'dell.com', 'Round Rock', 'Texas', 'United States', 'Dell Technologies provides computers, infrastructure, and IT services.'],
  ['HP Inc.', 'Consumer Electronics', 1939, 'hp.com', 'Palo Alto', 'California', 'United States', 'HP Inc. develops personal computers, printers, and related services.'],
  ['Lenovo', 'Consumer Electronics', 1984, 'lenovo.com', 'Beijing', 'Beijing', 'China', 'Lenovo develops personal computers, smartphones, servers, and IT solutions.'],
  ['Netflix', 'Entertainment', 1997, 'netflix.com', 'Los Gatos', 'California', 'United States', 'Netflix provides subscription streaming entertainment and produces films and series.'],
  ['Uber', 'Mobility and Delivery', 2009, 'uber.com', 'San Francisco', 'California', 'United States', 'Uber operates mobility, delivery, and freight technology platforms.'],
  ['Airbnb', 'Travel Technology', 2008, 'airbnb.com', 'San Francisco', 'California', 'United States', 'Airbnb operates a platform for booking stays and experiences.'],
  ['Spotify', 'Music Streaming', 2006, 'spotify.com', 'Stockholm', 'Stockholm County', 'Sweden', 'Spotify provides audio streaming for music, podcasts, and other audio content.'],
  ['Zoom', 'Software', 2011, 'zoom.us', 'San Jose', 'California', 'United States', 'Zoom provides video communications and collaboration software.'],
  ['Atlassian', 'Software', 2002, 'atlassian.com', 'Sydney', 'New South Wales', 'Australia', 'Atlassian develops collaboration, project tracking, and software development tools.'],
  ['Canva', 'Software', 2013, 'canva.com', 'Sydney', 'New South Wales', 'Australia', 'Canva provides an online visual communication and design platform.'],
  ['Shopify', 'E-commerce Software', 2006, 'shopify.com', 'Ottawa', 'Ontario', 'Canada', 'Shopify provides commerce software for businesses selling online and in person.'],
  ['Stripe', 'Financial Technology', 2010, 'stripe.com', 'South San Francisco', 'California', 'United States', 'Stripe provides payment processing and financial infrastructure software.'],
  ['PayPal', 'Financial Technology', 1998, 'paypal.com', 'San Jose', 'California', 'United States', 'PayPal operates digital payment and commerce services.'],
  ['Visa', 'Financial Services', 1958, 'visa.com', 'San Francisco', 'California', 'United States', 'Visa operates a global electronic payments network.'],
  ['Mastercard', 'Financial Services', 1966, 'mastercard.com', 'Purchase', 'New York', 'United States', 'Mastercard operates a global payments technology network.'],
  ['JPMorganChase', 'Banking', 1799, 'jpmorganchase.com', 'New York', 'New York', 'United States', 'JPMorganChase provides consumer, commercial, investment banking, and financial services.'],
  ['Goldman Sachs', 'Financial Services', 1869, 'goldmansachs.com', 'New York', 'New York', 'United States', 'Goldman Sachs provides investment banking, securities, and asset management services.'],
  ['Morgan Stanley', 'Financial Services', 1935, 'morganstanley.com', 'New York', 'New York', 'United States', 'Morgan Stanley provides investment banking, wealth management, and investment services.'],
  ['HSBC', 'Banking', 1865, 'hsbc.com', 'London', 'England', 'United Kingdom', 'HSBC is an international banking and financial services group.'],
  ['Citigroup', 'Banking', 1998, 'citi.com', 'New York', 'New York', 'United States', 'Citigroup provides banking and financial services to consumers, institutions, and governments.'],
  ['Barclays', 'Banking', 1690, 'barclays.com', 'London', 'England', 'United Kingdom', 'Barclays provides consumer, corporate, and investment banking services.'],
  ['American Express', 'Financial Services', 1850, 'americanexpress.com', 'New York', 'New York', 'United States', 'American Express provides payment, card, travel, and financial services.'],
  ['Wells Fargo', 'Banking', 1852, 'wellsfargo.com', 'San Francisco', 'California', 'United States', 'Wells Fargo provides banking, investment, and consumer and commercial finance services.'],
  ['Bank of America', 'Banking', 1998, 'bankofamerica.com', 'Charlotte', 'North Carolina', 'United States', 'Bank of America provides consumer, business, and investment banking services.'],
  ['Reliance Industries', 'Conglomerate', 1966, 'ril.com', 'Mumbai', 'Maharashtra', 'India', 'Reliance Industries operates businesses in energy, retail, digital services, and materials.'],
  ['Tata Motors', 'Automotive', 1945, 'tatamotors.com', 'Mumbai', 'Maharashtra', 'India', 'Tata Motors designs and manufactures passenger and commercial vehicles.'],
  ['Mahindra & Mahindra', 'Automotive', 1945, 'mahindra.com', 'Mumbai', 'Maharashtra', 'India', 'Mahindra & Mahindra makes vehicles, farm equipment, and related products.'],
  ['Maruti Suzuki', 'Automotive', 1981, 'marutisuzuki.com', 'New Delhi', 'Delhi', 'India', 'Maruti Suzuki manufactures and sells passenger vehicles in India.'],
  ['Larsen & Toubro', 'Engineering and Construction', 1938, 'larsentoubro.com', 'Mumbai', 'Maharashtra', 'India', 'Larsen & Toubro provides engineering, construction, manufacturing, and technology services.'],
  ['Adani Enterprises', 'Conglomerate', 1988, 'adanienterprises.com', 'Ahmedabad', 'Gujarat', 'India', 'Adani Enterprises develops businesses and infrastructure across multiple sectors.'],
  ['JSW Group', 'Conglomerate', 1982, 'jsw.in', 'Mumbai', 'Maharashtra', 'India', 'JSW Group operates businesses in steel, energy, infrastructure, cement, and related sectors.'],
  ['Hindustan Unilever', 'Consumer Goods', 1933, 'hul.co.in', 'Mumbai', 'Maharashtra', 'India', 'Hindustan Unilever manufactures and sells consumer products in India.'],
  ['ITC Limited', 'Consumer Goods', 1910, 'itcportal.com', 'Kolkata', 'West Bengal', 'India', 'ITC operates businesses in consumer goods, hotels, paperboards, packaging, and agriculture.'],
  ['Nestlé India', 'Consumer Goods', 1959, 'nestle.in', 'Gurugram', 'Haryana', 'India', 'Nestlé India manufactures and markets food and beverage products.'],
  ['Procter & Gamble', 'Consumer Goods', 1837, 'pg.com', 'Cincinnati', 'Ohio', 'United States', 'Procter & Gamble makes consumer health, hygiene, beauty, and household products.'],
  ['Unilever', 'Consumer Goods', 1929, 'unilever.com', 'London', 'England', 'United Kingdom', 'Unilever makes products across beauty, personal care, home care, and nutrition.'],
  ['PepsiCo', 'Food and Beverage', 1965, 'pepsico.com', 'Purchase', 'New York', 'United States', 'PepsiCo produces and distributes beverages and convenient foods.'],
  ['The Coca-Cola Company', 'Food and Beverage', 1892, 'coca-colacompany.com', 'Atlanta', 'Georgia', 'United States', 'The Coca-Cola Company markets beverage brands and operates a global bottling network.'],
  ['Walmart', 'Retail', 1962, 'corporate.walmart.com', 'Bentonville', 'Arkansas', 'United States', 'Walmart operates retail stores, e-commerce, and related services.'],
  ['IKEA', 'Retail', 1943, 'ikea.com', 'Delft', 'South Holland', 'Netherlands', 'IKEA designs and sells home furnishings and related services.'],
  ['Toyota', 'Automotive', 1937, 'global.toyota', 'Toyota City', 'Aichi', 'Japan', 'Toyota designs, manufactures, and sells vehicles and mobility products.'],
  ['BMW Group', 'Automotive', 1916, 'bmwgroup.com', 'Munich', 'Bavaria', 'Germany', 'BMW Group develops and manufactures premium cars and motorcycles.'],
  ['Mercedes-Benz Group', 'Automotive', 1926, 'group.mercedes-benz.com', 'Stuttgart', 'Baden-Württemberg', 'Germany', 'Mercedes-Benz Group develops and manufactures passenger cars and vans.'],
  ['Hyundai Motor Company', 'Automotive', 1967, 'hyundai.com', 'Seoul', 'Seoul', 'South Korea', 'Hyundai Motor Company manufactures vehicles and develops mobility technologies.'],
  ['Siemens', 'Engineering and Technology', 1847, 'siemens.com', 'Munich', 'Bavaria', 'Germany', 'Siemens provides industrial, infrastructure, mobility, and healthcare technology.'],
  ['Bosch', 'Engineering and Technology', 1886, 'bosch.com', 'Gerlingen', 'Baden-Württemberg', 'Germany', 'Bosch supplies mobility, industrial, consumer, and building technology.'],
  ['Schneider Electric', 'Energy and Automation', 1836, 'se.com', 'Rueil-Malmaison', 'Île-de-France', 'France', 'Schneider Electric provides energy management and industrial automation products.'],
  ['Shell', 'Energy', 1907, 'shell.com', 'London', 'England', 'United Kingdom', 'Shell operates in energy, chemicals, and related products and services.'],
  ['BP', 'Energy', 1909, 'bp.com', 'London', 'England', 'United Kingdom', 'BP operates in energy production, trading, and customer-facing energy services.'],
  ['Airbus', 'Aerospace', 1970, 'airbus.com', 'Toulouse', 'Occitanie', 'France', 'Airbus designs and manufactures commercial aircraft, helicopters, and space systems.'],
  ['Boeing', 'Aerospace', 1916, 'boeing.com', 'Arlington', 'Virginia', 'United States', 'Boeing designs and manufactures commercial aircraft, defense systems, and space technology.'],
  ['DHL Group', 'Logistics', 1969, 'group.dhl.com', 'Bonn', 'North Rhine-Westphalia', 'Germany', 'DHL Group provides international express, freight, and supply chain services.'],
  ['FedEx', 'Logistics', 1971, 'fedex.com', 'Memphis', 'Tennessee', 'United States', 'FedEx provides transportation, e-commerce, and business services.'],
  ['UPS', 'Logistics', 1907, 'ups.com', 'Atlanta', 'Georgia', 'United States', 'UPS provides package delivery, freight, and supply chain management services.'],
  ['Maersk', 'Logistics', 1904, 'maersk.com', 'Copenhagen', 'Capital Region', 'Denmark', 'Maersk provides container shipping, logistics, and supply chain services.'],
  ['Flipkart', 'E-commerce', 2007, 'flipkart.com', 'Bengaluru', 'Karnataka', 'India', 'Flipkart operates an e-commerce marketplace serving customers and sellers in India.'],
  ['PhonePe', 'Financial Technology', 2015, 'phonepe.com', 'Bengaluru', 'Karnataka', 'India', 'PhonePe provides digital payments and financial technology services.'],
  ['Razorpay', 'Financial Technology', 2014, 'razorpay.com', 'Bengaluru', 'Karnataka', 'India', 'Razorpay provides payment processing and financial products for businesses.'],
  ['Paytm', 'Financial Technology', 2010, 'paytm.com', 'Noida', 'Uttar Pradesh', 'India', 'Paytm provides digital payments and financial technology services.'],
]

const additionalRows = `
OpenAI|Artificial Intelligence|openai.com
Anthropic|Artificial Intelligence|anthropic.com
Databricks|Software|databricks.com
Snowflake|Software|snowflake.com
Palantir Technologies|Software|palantir.com
ServiceNow|Software|servicenow.com
Workday|Software|workday.com
Intuit|Financial Software|intuit.com
Autodesk|Software|autodesk.com
Figma|Software|figma.com
GitHub|Software|github.com
GitLab|Software|gitlab.com
HashiCorp|Software|hashicorp.com
MongoDB|Software|mongodb.com
Elastic|Software|elastic.co
Confluent|Software|confluent.io
Datadog|Software|datadoghq.com
Cloudflare|Internet Infrastructure|cloudflare.com
Akamai Technologies|Internet Infrastructure|akamai.com
Okta|Cybersecurity|okta.com
CrowdStrike|Cybersecurity|crowdstrike.com
Palo Alto Networks|Cybersecurity|paloaltonetworks.com
Fortinet|Cybersecurity|fortinet.com
Zscaler|Cybersecurity|zscaler.com
Rapid7|Cybersecurity|rapid7.com
SentinelOne|Cybersecurity|sentinelone.com
Tenable|Cybersecurity|tenable.com
Proofpoint|Cybersecurity|proofpoint.com
Twilio|Software|twilio.com
Dropbox|Software|dropbox.com
Box|Software|box.com
DocuSign|Software|docusign.com
HubSpot|Software|hubspot.com
ZoomInfo|Software|zoominfo.com
Reddit|Internet Platforms|redditinc.com
Pinterest|Internet Platforms|pinterest.com
Snap Inc.|Internet Platforms|snap.com
Baidu|Internet Platforms|baidu.com
Tencent|Internet Platforms|tencent.com
Alibaba Group|E-commerce and Technology|alibabagroup.com
ByteDance|Internet Platforms|bytedance.com
Meituan|E-commerce and Technology|meituan.com
JD.com|E-commerce|jd.com
Naver|Internet Platforms|navercorp.com
Kakao|Internet Platforms|kakao.com
Grab|Mobility and Financial Technology|grab.com
Sea Limited|Internet and E-commerce|sea.com
Rakuten Group|E-commerce and Financial Technology|rakuten.com
Mercado Libre|E-commerce and Financial Technology|mercadolibre.com
Nubank|Financial Technology|nubank.com.br
Globant|Information Technology Services|globant.com
EPAM Systems|Information Technology Services|epam.com
Thoughtworks|Information Technology Services|thoughtworks.com
Red Hat|Enterprise Software|redhat.com
SUSE|Enterprise Software|suse.com
Broadcom|Semiconductors and Software|broadcom.com
Micron Technology|Semiconductors|micron.com
Taiwan Semiconductor Manufacturing Company|Semiconductors|tsmc.com
ASML|Semiconductors|asml.com
Arm Holdings|Semiconductors|arm.com
MediaTek|Semiconductors|mediatek.com
SK hynix|Semiconductors|skhynix.com
Marvell Technology|Semiconductors|marvell.com
Analog Devices|Semiconductors|analog.com
Texas Instruments|Semiconductors|ti.com
Applied Materials|Semiconductor Equipment|appliedmaterials.com
Lam Research|Semiconductor Equipment|lamresearch.com
KLA Corporation|Semiconductor Equipment|kla.com
Tokyo Electron|Semiconductor Equipment|tel.com
GlobalFoundries|Semiconductors|gf.com
NXP Semiconductors|Semiconductors|nxp.com
Infineon Technologies|Semiconductors|infineon.com
STMicroelectronics|Semiconductors|st.com
ON Semiconductor|Semiconductors|onsemi.com
Western Digital|Data Storage|westerndigital.com
Seagate Technology|Data Storage|seagate.com
NetApp|Information Technology|netapp.com
Pure Storage|Information Technology|purestorage.com
Nutanix|Enterprise Software|nutanix.com
VMware|Enterprise Software|vmware.com
Atlassian|Software|atlassian.com
UiPath|Software|uipath.com
Guidewire Software|Software|guidewire.com
Veeva Systems|Software|veeva.com
Paycom|Software|paycom.com
Paylocity|Software|paylocity.com
Q2 Holdings|Financial Software|q2.com
Toast|Financial Technology|toasttab.com
Block, Inc.|Financial Technology|block.xyz
Adyen|Financial Technology|adyen.com
Wise|Financial Technology|wise.com
Revolut|Financial Technology|revolut.com
Klarna|Financial Technology|klarna.com
Monzo|Financial Technology|monzo.com
Chime|Financial Technology|chime.com
SoFi|Financial Technology|sofi.com
Robinhood|Financial Technology|robinhood.com
Coinbase|Financial Technology|coinbase.com
Kraken|Financial Technology|kraken.com
Binance|Financial Technology|binance.com
Deutsche Bank|Banking|db.com
BNP Paribas|Banking|group.bnpparibas
Banco Santander|Banking|santander.com
BBVA|Banking|bbva.com
ING Group|Banking|ing.com
Société Générale|Banking|societegenerale.com
NatWest Group|Banking|natwestgroup.com
Lloyds Banking Group|Banking|lloydsbankinggroup.com
Standard Chartered|Banking|sc.com
Mitsubishi UFJ Financial Group|Banking|mufg.jp
Mizuho Financial Group|Banking|mizuho-fg.com
Sumitomo Mitsui Financial Group|Banking|smfg.co.jp
Nomura Holdings|Financial Services|nomura.com
Royal Bank of Canada|Banking|rbc.com
TD Bank Group|Banking|td.com
Scotiabank|Banking|scotiabank.com
BMO Financial Group|Banking|bmo.com
CIBC|Banking|cibc.com
Manulife|Insurance|manulife.com
Sun Life|Insurance|sunlife.com
AIA Group|Insurance|aia.com
Prudential plc|Insurance|prudentialplc.com
Allianz|Insurance|allianz.com
AXA|Insurance|axa.com
Zurich Insurance Group|Insurance|zurich.com
Munich Re|Insurance|munichre.com
Swiss Re|Insurance|swissre.com
BlackRock|Asset Management|blackrock.com
Blackstone|Investment Management|blackstone.com
KKR|Investment Management|kkr.com
Apollo Global Management|Investment Management|apollo.com
The Carlyle Group|Investment Management|carlyle.com
Vanguard|Asset Management|vanguard.com
Fidelity Investments|Asset Management|fidelity.com
Charles Schwab|Financial Services|schwab.com
State Street|Financial Services|statestreet.com
Franklin Templeton|Asset Management|franklintempleton.com
T. Rowe Price|Asset Management|troweprice.com
FIS|Financial Technology|fisglobal.com
Fiserv|Financial Technology|fiserv.com
Global Payments|Financial Technology|globalpayments.com
Payoneer|Financial Technology|payoneer.com
Remitly|Financial Technology|remitly.com
Marsh McLennan|Professional Services|mmc.com
Aon|Professional Services|aon.com
WTW|Professional Services|wtwco.com
Experian|Information Services|experian.com
Equifax|Information Services|equifax.com
TransUnion|Information Services|transunion.com
Moody's|Financial Services|moodys.com
S&P Global|Financial Services|spglobal.com
MSCI|Financial Services|msci.com
CME Group|Financial Services|cmegroup.com
Nasdaq|Financial Services|nasdaq.com
Intercontinental Exchange|Financial Services|ice.com
London Stock Exchange Group|Financial Services|lseg.com
Deutsche Börse|Financial Services|deutsche-boerse.com
Morningstar|Financial Services|morningstar.com
Jefferies|Financial Services|jefferies.com
Lazard|Financial Services|lazard.com
Evercore|Financial Services|evercore.com
Raymond James|Financial Services|raymondjames.com
Truist Financial|Banking|truist.com
Capital One|Banking|capitalone.com
PNC Financial Services|Banking|pnc.com
U.S. Bancorp|Banking|usbank.com
KeyBank|Banking|key.com
Huntington Bancshares|Banking|huntington.com
Fifth Third Bancorp|Banking|53.com
Regions Financial|Banking|regions.com
Synchrony Financial|Financial Services|synchrony.com
Discover Financial Services|Financial Services|discover.com
Johnson & Johnson|Healthcare|jnj.com
Pfizer|Healthcare|pfizer.com
Merck & Co.|Healthcare|merck.com
Eli Lilly and Company|Healthcare|lilly.com
AbbVie|Healthcare|abbvie.com
Bristol Myers Squibb|Healthcare|bms.com
Gilead Sciences|Healthcare|gilead.com
Amgen|Healthcare|amgen.com
Moderna|Healthcare|modernatx.com
Regeneron|Healthcare|regeneron.com
Novartis|Healthcare|novartis.com
Roche|Healthcare|roche.com
Sanofi|Healthcare|sanofi.com
AstraZeneca|Healthcare|astrazeneca.com
GSK|Healthcare|gsk.com
Bayer|Healthcare|bayer.com
Novo Nordisk|Healthcare|novonordisk.com
Boehringer Ingelheim|Healthcare|boehringer-ingelheim.com
Takeda Pharmaceutical|Healthcare|takeda.com
Daiichi Sankyo|Healthcare|daiichisankyo.com
CSL|Healthcare|csl.com
Thermo Fisher Scientific|Healthcare|thermofisher.com
Danaher|Healthcare|danaher.com
Abbott|Healthcare|abbott.com
Medtronic|Healthcare|medtronic.com
Stryker|Healthcare|stryker.com
GE HealthCare|Healthcare|gehealthcare.com
Siemens Healthineers|Healthcare|siemens-healthineers.com
Philips|Healthcare|philips.com
Boston Scientific|Healthcare|bostonscientific.com
Becton Dickinson|Healthcare|bd.com
Intuitive Surgical|Healthcare|intuitive.com
Edwards Lifesciences|Healthcare|edwards.com
HCA Healthcare|Healthcare|hcahealthcare.com
UnitedHealth Group|Healthcare|unitedhealthgroup.com
CVS Health|Healthcare|cvshealth.com
Cigna Group|Healthcare|thecignagroup.com
Elevance Health|Healthcare|elevancehealth.com
Humana|Healthcare|humana.com
McKesson|Healthcare|mckesson.com
Cardinal Health|Healthcare|cardinalhealth.com
Walgreens Boots Alliance|Healthcare|walgreensbootsalliance.com
Quest Diagnostics|Healthcare|questdiagnostics.com
Labcorp|Healthcare|labcorp.com
Fresenius|Healthcare|fresenius.com
IQVIA|Healthcare|iqvia.com
Illumina|Healthcare|illumina.com
Biogen|Healthcare|biogen.com
Vertex Pharmaceuticals|Healthcare|vrtx.com
Baxter International|Healthcare|baxter.com
ResMed|Healthcare|resmed.com
Apollo Hospitals|Healthcare|apollohospitals.com
Dr. Reddy's Laboratories|Healthcare|drreddys.com
Sun Pharmaceutical Industries|Healthcare|sunpharma.com
Cipla|Healthcare|cipla.com
Lupin|Healthcare|lupin.com
Biocon|Healthcare|biocon.com
Fortis Healthcare|Healthcare|fortishealthcare.com
Max Healthcare|Healthcare|maxhealthcare.in
Mankind Pharma|Healthcare|mankindpharma.com
Aurobindo Pharma|Healthcare|aurobindo.com
Medline|Healthcare|medline.com
McDonald's|Food and Beverage|corporate.mcdonalds.com
Starbucks|Food and Beverage|starbucks.com
Yum! Brands|Food and Beverage|yum.com
Restaurant Brands International|Food and Beverage|rbi.com
Domino's Pizza|Food and Beverage|dominos.com
Chipotle Mexican Grill|Food and Beverage|chipotle.com
DoorDash|Food and Delivery|doordash.com
Instacart|Food and Delivery|instacart.com
Target|Retail|corporate.target.com
Costco|Retail|costco.com
The Home Depot|Retail|homedepot.com
Lowe's|Retail|lowes.com
Best Buy|Retail|bestbuy.com
Kroger|Retail|thekrogerco.com
TJX Companies|Retail|tjx.com
Macy's|Retail|macysinc.com
Nordstrom|Retail|nordstrom.com
Lululemon|Apparel|lululemon.com
Nike|Apparel|nike.com
Adidas|Apparel|adidas-group.com
Puma|Apparel|about.puma.com
Levi Strauss & Co.|Apparel|levistrauss.com
Gap Inc.|Apparel|gapinc.com
Inditex|Apparel|inditex.com
H&M Group|Apparel|hmgroup.com
Fast Retailing|Apparel|fastretailing.com
LVMH|Luxury Goods|lvmh.com
Kering|Luxury Goods|kering.com
Richemont|Luxury Goods|richemont.com
Estée Lauder Companies|Consumer Goods|elcompanies.com
L'Oréal|Consumer Goods|loreal.com
Colgate-Palmolive|Consumer Goods|colgatepalmolive.com
Kimberly-Clark|Consumer Goods|kimberly-clark.com
Reckitt|Consumer Goods|reckitt.com
Danone|Food and Beverage|danone.com
Mondelez International|Food and Beverage|mondelezinternational.com
Kraft Heinz|Food and Beverage|kraftheinzcompany.com
General Mills|Food and Beverage|generalmills.com
Kellanova|Food and Beverage|kellanova.com
Mars|Food and Beverage|mars.com
Tyson Foods|Food and Beverage|tysonfoods.com
JBS|Food and Beverage|jbs.com.br
eBay|E-commerce|ebayinc.com
Etsy|E-commerce|etsy.com
PDD Holdings|E-commerce|pddholdings.com
Shein|E-commerce|sheingroup.com
Wayfair|E-commerce|wayfair.com
Coupang|E-commerce|coupang.com
Carrefour|Retail|carrefour.com
Tesco|Retail|tescoplc.com
Aldi|Retail|aldi.com
Lidl|Retail|lidl.com
Marks & Spencer|Retail|corporate.marksandspencer.com
J Sainsbury|Retail|about.sainsburys.co.uk
Ahold Delhaize|Retail|aholddelhaize.com
Publix|Retail|publix.com
7-Eleven|Retail|7-eleven.com
Circle K|Retail|circlek.com
Reliance Retail|Retail|relianceretail.com
DMart|Retail|dmartindia.com
Tata Consumer Products|Food and Beverage|tataconsumer.com
Coles Group|Retail|colesgroup.com.au
Woolworths Group|Retail|woolworthsgroup.com.au
Loblaw Companies|Retail|loblaw.ca
Canadian Tire|Retail|canadiantire.ca
Dollar General|Retail|dollargeneral.com
Dollar Tree|Retail|dollartree.com
Ross Stores|Retail|rossstores.com
Burlington Stores|Retail|burlington.com
Williams-Sonoma|Retail|williams-sonomainc.com
Ulta Beauty|Retail|ulta.com
Sephora|Retail|sephora.com
Chewy|E-commerce|chewy.com
AutoZone|Retail|autozone.com
O'Reilly Automotive|Retail|oreillyauto.com
Tractor Supply Company|Retail|tractorsupply.com
CarMax|Retail|carmax.com
Mercari|E-commerce|mercari.com
ZOZO|E-commerce|zozo.com
Kingfisher plc|Retail|kingfisher.com
Isetan Mitsukoshi|Retail|imhds.co.jp
Caterpillar|Industrial Equipment|caterpillar.com
John Deere|Industrial Equipment|deere.com
Honeywell|Industrial Technology|honeywell.com
3M|Industrial Technology|3m.com
GE Aerospace|Aerospace|geaerospace.com
GE Vernova|Energy Technology|gevernova.com
Lockheed Martin|Aerospace and Defense|lockheedmartin.com
RTX|Aerospace and Defense|rtx.com
Northrop Grumman|Aerospace and Defense|northropgrumman.com
General Dynamics|Aerospace and Defense|gd.com
BAE Systems|Aerospace and Defense|baesystems.com
Rolls-Royce|Aerospace and Engineering|rolls-royce.com
Safran|Aerospace and Engineering|safran-group.com
Thales|Aerospace and Defense|thalesgroup.com
Leonardo|Aerospace and Defense|leonardo.com
Mitsubishi Heavy Industries|Industrial Engineering|mhi.com
Kawasaki Heavy Industries|Industrial Engineering|global.kawasaki.com
Hitachi|Industrial Technology|hitachi.com
Panasonic Holdings|Consumer Electronics|holdings.panasonic
Toshiba|Industrial Technology|global.toshiba
Fujitsu|Information Technology|global.fujitsu
NEC Corporation|Information Technology|nec.com
ABB|Industrial Technology|global.abb
Eaton|Industrial Technology|eaton.com
Emerson|Industrial Technology|emerson.com
Rockwell Automation|Industrial Technology|rockwellautomation.com
Parker Hannifin|Industrial Technology|parker.com
Cummins|Industrial Equipment|cummins.com
PACCAR|Automotive|paccar.com
Volvo Group|Automotive|volvogroup.com
Scania|Automotive|scania.com
Daimler Truck|Automotive| daimlertruck.com
Stellantis|Automotive|stellantis.com
Renault Group|Automotive|renaultgroup.com
Ferrari|Automotive|ferrari.com
Volkswagen Group|Automotive|volkswagen-group.com
Porsche AG|Automotive|porsche.com
Ford Motor Company|Automotive|ford.com
General Motors|Automotive|gm.com
Rivian|Automotive|rivian.com
Lucid Motors|Automotive|lucidmotors.com
BYD Company|Automotive|byd.com
NIO|Automotive|nio.com
XPeng|Automotive|xpeng.com
Kia|Automotive|kia.com
Geely|Automotive|geely.com
SAIC Motor|Automotive|saicmotor.com
Honda Motor|Automotive|global.honda
Nissan Motor|Automotive|global.nissan
Subaru Corporation|Automotive|subaru.co.jp
Mazda Motor|Automotive|mazda.com
Suzuki Motor|Automotive|globalsuzuki.com
Airbus|Aerospace|airbus.com
Boeing|Aerospace|boeing.com
Delta Air Lines|Airlines|delta.com
United Airlines|Airlines|united.com
American Airlines|Airlines|aa.com
Southwest Airlines|Airlines|southwest.com
JetBlue|Airlines|jetblue.com
Alaska Airlines|Airlines|alaskaair.com
Air Canada|Airlines|aircanada.com
WestJet|Airlines|westjet.com
Lufthansa Group|Airlines|lufthansagroup.com
Air France-KLM|Airlines|airfranceklm.com
International Airlines Group|Airlines|iairgroup.com
Ryanair|Airlines|ryanair.com
easyJet|Airlines|easyjet.com
Turkish Airlines|Airlines|turkishairlines.com
Emirates|Airlines|emirates.com
Qatar Airways|Airlines|qatarairways.com
Etihad Airways|Airlines|etihad.com
Singapore Airlines|Airlines|singaporeair.com
Cathay Pacific|Airlines|cathaypacific.com
Qantas|Airlines|qantas.com
Air India|Airlines|airindia.com
SpiceJet|Airlines|spicejet.com
AirAsia|Airlines|airasia.com
Malaysia Airlines|Airlines|malaysiaairlines.com
Japan Airlines|Airlines|jal.com
All Nippon Airways|Airlines|ana.co.jp
Korean Air|Airlines|koreanair.com
LATAM Airlines|Airlines|latamairlines.com
Avianca|Airlines|avianca.com
Copa Airlines|Airlines|copaair.com
Marriott International|Hospitality|marriott.com
Hilton|Hospitality|hilton.com
Hyatt Hotels|Hospitality|hyatt.com
Accor|Hospitality|group.accor.com
`.trim().split(String.fromCharCode(10)).map((line) => {
  const [companyName, industry, domain] = line.split('|')
  const description = industry === 'Artificial Intelligence'
    ? `${companyName} develops artificial intelligence products and services.`
    : industry === 'Healthcare'
      ? `${companyName} provides healthcare products, services, or technologies.`
      : industry === 'Banking'
        ? `${companyName} provides banking products and financial services.`
        : industry === 'Insurance'
          ? `${companyName} provides insurance and related financial services.`
          : industry === 'Airlines'
            ? `${companyName} operates passenger air travel services.`
            : industry === 'Logistics'
              ? `${companyName} provides transportation, delivery, or supply-chain services.`
              : industry === 'Retail'
                ? `${companyName} operates retail businesses serving consumers and communities.`
                : industry === 'Food and Beverage' || industry === 'Food and Delivery'
                  ? `${companyName} operates in food, beverage, restaurant, or delivery services.`
                  : industry === 'Telecommunications'
                    ? `${companyName} provides telecommunications and connectivity services.`
                    : industry.includes('Video Games') || industry.includes('Media')
                      ? `${companyName} develops or distributes media and entertainment products.`
                      : `${companyName} develops products or services in the ${industry.toLowerCase()} sector.`
  return [companyName.trim(), industry.trim(), null, domain.trim(), null, null, null, description]
})

const existingNames = new Set(rows.map(([companyName]) => companyName.trim().toLowerCase()))
const newCompanyRows = additionalRows.filter(([companyName]) => !existingNames.has(companyName.trim().toLowerCase())).slice(0, 400)
if (newCompanyRows.length !== 400) throw new Error('The catalogue extension must provide 400 new real companies')
rows.push(...newCompanyRows)

const simpleIconSlugs = {
  'Tech Mahindra': 'techmahindra',
  'Persistent Systems': 'persistent',
  'Samsung Electronics': 'samsung',
  'HP Inc.': 'hp',
  JPMorganChase: 'jpmorganchase',
  'The Coca-Cola Company': 'cocacola',
  'BMW Group': 'bmw',
  'Mercedes-Benz Group': 'mercedesbenz',
  'Hyundai Motor Company': 'hyundai',
  'DHL Group': 'dhl',
  'Procter & Gamble': 'proctergamble',
  'Hindustan Unilever': 'hindustanunilever',
  'Mahindra & Mahindra': 'mahindra',
  'Larsen & Toubro': 'larsentoubro',
  'ITC Limited': 'itc',
  'Nestlé India': 'nestle',
  'Adani Enterprises': 'adani',
  'JSW Group': 'jsw',
  'Maruti Suzuki': 'marutisuzuki',
  'Meta Platforms': 'meta',
  'Dell Technologies': 'dell',
}

const faviconLogoSlugs = new Set([
  'techmahindra', 'mphasis', 'coforge', 'oracle', 'microsoft', 'amazon',
  'adobe', 'ibm', 'salesforce', 'capgemini', 'cognizant', 'deloitte', 'ey', 'kpmg', 'pwc',
  'canva', 'jpmorganchase', 'morganstanley', 'citigroup', 'relianceindustries', 'tatamotors',
  'marutisuzuki', 'larsentoubro', 'adani', 'jsw', 'hindustanunilever', 'itc', 'nestle',
  'proctergamble', 'pepsico', 'walmart', 'mercedesbenz', 'bp', 'maersk', 'flipkart',
])
const jpegLogoSlugs = new Set(['canva', 'jpmorganchase', 'morganstanley', 'nestle', 'proctergamble'])

export const companyProfiles = rows.map(([companyName, industry, foundedYear, domain, city, state, country, description]) => {
  const logoSlug = simpleIconSlugs[companyName] || companyName.toLowerCase().replace(/[^a-z0-9]+/g, '')
  return {
    companyName,
    industry,
    foundedYear,
    website: `https://${domain}`,
    logoDomain: domain,
    logoSlug,
    logoFormat: foundedYear == null ? 'remote' : faviconLogoSlugs.has(logoSlug) ? (jpegLogoSlugs.has(logoSlug) ? 'jpg' : 'png') : 'svg',
    description,
    city,
    state,
    country,
  }
})

if (companyProfiles.length !== 500 || new Set(companyProfiles.map(({ companyName }) => companyName.toLowerCase())).size !== 500) {
  throw new Error('The public company catalogue must contain 500 unique companies')
}
