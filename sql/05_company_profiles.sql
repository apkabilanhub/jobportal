-- Public company profiles used by the sample portal.
USE job_portal;
UPDATE companies SET company_description = CASE company_name
  WHEN 'Infosys' THEN 'Infosys provides digital services and consulting, including cloud, data, engineering, and business transformation.'
  WHEN 'Tata Consultancy Services' THEN 'Tata Consultancy Services provides IT services, consulting, and business solutions to organizations worldwide.'
  WHEN 'Wipro' THEN 'Wipro is a technology services and consulting company offering digital, cloud, engineering, and business process services.'
  WHEN 'HCLTech' THEN 'HCLTech provides IT services, engineering, software, and digital transformation solutions.'
  WHEN 'Zoho Corporation' THEN 'Zoho Corporation develops cloud-based business software for sales, finance, collaboration, and productivity.'
  WHEN 'HDFC Bank' THEN 'HDFC Bank is an Indian private-sector bank offering retail, wholesale, and digital banking services.'
  WHEN 'ICICI Bank' THEN 'ICICI Bank is an Indian private-sector bank providing retail, corporate, and digital financial services.'
  WHEN 'Axis Bank' THEN 'Axis Bank is an Indian private-sector bank serving retail, corporate, and small-business customers.'
  WHEN 'Bharti Airtel' THEN 'Bharti Airtel provides mobile, broadband, and enterprise telecommunications services.'
  WHEN 'IndiGo' THEN 'IndiGo is an Indian airline operating domestic and international passenger flights.'
  WHEN 'Zomato' THEN 'Zomato operates a restaurant discovery and food-ordering platform with related delivery services.'
  WHEN 'Swiggy' THEN 'Swiggy operates an on-demand platform for food delivery and convenience services.'
  ELSE company_description END
WHERE company_name IN ('Infosys', 'Tata Consultancy Services', 'Wipro', 'HCLTech', 'Zoho Corporation', 'HDFC Bank', 'ICICI Bank', 'Axis Bank', 'Bharti Airtel', 'IndiGo', 'Zomato', 'Swiggy');
