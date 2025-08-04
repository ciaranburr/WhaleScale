/* File: About.js
* Authors: August Hao, Ciaran Burr 
* Purpose: Provides the About page component displaying project background,
* scope, researcher information, and team member details.
*/
import React from 'react';
import './About.css';

const About = () => {
 // Team member data structure containing information about each developer 
 const teamMembers = [
   {
     name: "August Hao",
     year: "Class of 2027",
     major: "Electrical & Computer Engineering and Computer Science",
     period: "Spring 2025"
   },
   {
     name: "Alan Qiao",
     year: "Class of 2027",
     major: "Computer Science and Statistics",
     period: "Spring 2025"
   },
   {
     name: "Ciaran Burr",
     year: "Class of 2027",
     major: "Computer Science and Statistics",
     period: "Spring 2025 - Present"
   },
    {
     name: "Jason Fitzpatrick",
     year: "Class of 2025",
     major: "Electrical & Computer Engineering and Computer Science",
     period: "Spring 2025"
   }
 ];

 return (
   <div className="about-container">
     <h1>About Whale Scale</h1>

     {/* Background section explaining the context and importance of the project */}     
     <section className="background-section">
       <h2>Background</h2>
       <p>
         The Duke Marine Robotics and Remote Sensing Laboratory (MaRRS Lab) conducts cutting-edge research on marine mammals, 
         particularly focusing on whale populations. Their work combines advanced robotics, remote sensing technologies, and 
         computer vision to study whale behavior, health, and population dynamics. This research is crucial for understanding 
         the impacts of climate change and human activities on marine ecosystems, and for developing effective conservation strategies.
       </p>
     </section>

     {/* Project scope section detailing the tool's capabilities and features */}
     <section className="scope-section">
       <h2>Project Scope</h2>
       <p>
         Whale Scale is a web-based tool designed to assist marine biologists, researchers, students, teachers, and whale enthusiasts in measuring and analyzing whale dimensions from aerial photographs. 
         The platform provides a suite of measurement tools including length, width, and area calculations, enabling researchers to:
       </p>
       <ul className="scope-list">
         <li>Accurately measure whale dimensions from drone and aerial imagery</li>
         <li>Calculate body condition indices to assess whale health</li>
         <li>Track changes in whale size and population over time</li>
         <li>Export measurement data for further analysis</li>
       </ul>
       <p>
         By providing precise measurement capabilities and data analysis tools, Whale Scale helps researchers better understand whale health, 
         growth patterns, and the impacts of environmental changes on marine mammal populations.
       </p>
     </section>

     {/* Client section featuring information about David Johnston, can add his team */}
     <section className="client-section">
       <h2>Researchers</h2>
       <div className="client-info">
         <img 
           src="https://nicholas.duke.edu/sites/default/files/styles/square/public/images/image_3345362.jpg?h=199d8c1f&itok=4TIWY7DT" 
           alt="David Johnston" 
           className="client-image"
         />
         <h3>David Johnston</h3>
         <p>Duke Marine Robotics and Remote Sensing Laboratory (MaRRS Lab)</p>
         <p>Duke University</p>
       </div>
     </section>

     {/* Team section displaying information about our Whale Scale dev team */}
     <section className="team-section">
       <h2>Development Team</h2>
       <div className="team-grid">
         {teamMembers.map((member, index) => (
           <div key={index} className="team-member">
             <h3>{member.name}</h3>
             <p>{member.year}</p>
             <p>{member.major}</p>
             <p className="development-period">{member.period}</p>
           </div>
         ))}
       </div>
     </section>
   </div>
 );
};

export default About;