export const GLOBAL_DATA = {
    "Tender Palms School": {
    "Upper Primary Coding and Robotics": {
      projects: [
        {
          title: "Scratch: Maze Runner Game",
          desc: "Students engineered a classic navigation game in Scratch. They focused on collision detection logic where the player must navigate a character through obstacles using arrow keys without touching the maze walls.",
          achievement: "Mastered color-sensing blocks, coordinate-based movement (X/Y), and conditional logic to trigger 'game over' or 'win' states."
        },
        {
          title: "MIT App Inventor: Photo Editor & Drawing App",
          desc: "Learners developed mobile applications including a functional Photo Editor and a Drawing App. They utilized the canvas component to enable touch-screen drawing and programmed buttons to apply digital filters or clear the screen.",
          achievement: "Understood mobile UI/UX design and event-driven blocks, successfully bridging the gap between digital art and mobile software development."
        },
        {
          title: "EV3 Mindstorms: Robotics Fundamentals",
          desc: "Students explored advanced robotics using the EV3 Mindstorms kit. They built a base drive and systematically tested every sensor—ultrasonic, color, and touch—to understand how hardware perceives the physical environment.",
          achievement: "Successfully programmed autonomous movements, demonstrating proficiency in using sensor data to control motor behavior and navigate obstacle courses."
        }
      ],
      images: ["/tp-scratch-maze.png", "/tp-photo-editor.png", "/tp-ev3-robot.png"]
    },
    "Lower Primary Coding and Robotics": {
      projects: [
        {
          title: "Scratch: Storytelling & Mouse Clicker Games",
          desc: "Younger students explored digital literacy by creating interactive narratives and high-energy clicker games in Scratch. They focused on sequence-based storytelling using dialogue blocks and event-driven triggers to capture mouse clicks.",
          achievement: "Gained foundational skills in narrative sequencing and understood the relationship between user actions (clicks) and software responses (scoring/animation)."
        },
        {
          title: "Robotics: Cooling Fan & Space Rover",
          desc: "Using robotic kits, students engineered a motorized cooling fan and a space rover model. They investigated mechanical assembly and motor control to perform specific environmental tasks.",
          achievement: "Learned the basics of hardware assembly, understanding how motors and gears work together to create motion."
        },
        {
          title: "Scratch: Ping Pong Game",
          desc: "Pupils built a classic paddle-and-ball game in Scratch, focusing on motion logic and basic physics like bouncing and speed variables.",
          achievement: "Understood the concept of loops and variables for tracking score and maintaining continuous game movement."
        }
      ],
      images: ["/tp-lower-scratch.png", "/tp-lower-rover.png", "/tp-lower-pingpong.png"]
    }
  },
  "Emerald Primary School": {
    "Year 6 Coding and Robotics": {
      projects: [
        {
          title: "Endless Runner Game (Scratch)",
          desc: "Students built a high-speed game featuring a runner with gravity physics, jumping mechanics, and procedural obstacle spawning using cloning. They implemented scoring systems and a difficulty curve that increases speed over time.",
          achievement: "Mastered variables for physics (yVelocity/gravity), cloning for obstacles, and complex game state management (start/play/game-over)."
        },
        {
          title: "Motorcycle: Racing in the Snow",
          desc: "A hybrid project using LEGO WeDo and Scratch. Students built a motorcycle chassis adapted for snow (wide tires/skis) and programmed it to respond to tilt sensors for steering while navigating a physical track with digital lap timing.",
          achievement: "Successfully integrated physical hardware with Scratch extensions, using sensor thresholds to control motor speed and handle track hazards."
        },
        {
          title: "Grabbing Objects Robot",
          desc: "After studying human gripping mechanisms, students engineered a robotic grabber. They programmed the motor to execute precise opening and closing sequences to pick up, move, and release objects of various sizes and weights.",
          achievement: "Understood mechanical advantage and gear movement while programming motor-driven grasping actions to mimic human hand functionality."
        }
      ],
      images: ["/y6-runner.png", "/y6-motorcycle.png", "/y6-grabber.png"]
    },
    "Year 5 Coding and Robotics": {
      projects: [
        {
          title: "Space Shooter Game (Scratch)",
          desc: "Learners developed a full combat game where they programmed a spaceship to fire laser clones. They implemented random enemy spawning, collision detection, and a scoring system that tracks hits while managing player lives.",
          achievement: "Demonstrated proficiency in cloning for projectiles, using random operators for AI spawning, and managing global variables for scoring and health."
        },
        {
          title: "Alien Hunter (LEGO WeDo & Scratch)",
          desc: "Students built a physical turret system and used the WeDo motion sensor to trigger digital firing actions in Scratch. The project combined hardware sensing with software logic to create an interactive 'hunting' experience.",
          achievement: "Successfully paired hardware sensors with software broadcasts, allowing physical proximity to trigger digital animations and scoring events."
        },
        {
          title: "Luna Rover Mission",
          desc: "Pupils engineered a lunar rover designed for rough terrain. They programmed the robot to execute essential mission maneuvers—moving forward, reversing, and turning—to navigate a simulated Moon surface obstacle course.",
          achievement: "Understood the relationship between motor timing and physical distance, while debugging pathing sequences for mission-critical objectives."
        }
      ],
      images: ["/y5-space-shooter.png", "/y5-alien-hunter.png", "/y5-luna-rover.png"]
    },
    "Year 4 Coding and Robotics": {
      projects: [
        {
          title: "Maze Runner Game (Scratch)",
          desc: "Students designed a navigation-based game where they programmed a character to move through a maze. They implemented color-sensing logic for wall detection and created a goal-based 'Win' condition with audio-visual feedback.",
          achievement: "Gained mastery over X/Y coordinate movement, conditional sensing (if-touching-color), and the implementation of game rules through loop-based checking."
        },
        {
          title: "Shooter Game (LEGO WeDo & Scratch)",
          desc: "A creative integration project where students built a physical motorized turret and used sensors as triggers. They programmed Scratch to animate projectiles and track hits against digital target sprites.",
          achievement: "Learners successfully bridged physical triggers with digital actions, mastering 'broadcast' blocks and variable-based scoring systems."
        },
        {
          title: "Drop and Rescue Robot",
          desc: "Students engineered a rescue helicopter model featuring a motorized pulley and hook system. They programmed precise motor rotation to safely lift and lower objects, simulating disaster relief missions.",
          achievement: "Demonstrated the practical use of pulleys and motor reversing to control vertical movement, while applying engineering logic to solve real-world rescue scenarios."
        }
      ],
      images: ["/y4-maze-game.png", "/y4-turret-shooter.png", "/y4-rescue-robot.png"]
    },
    "Year 3 Coding and Robotics": {
      projects: [
        {
          title: "Dance Party Project (Scratch)",
          desc: "Students created a synchronized digital dance party. They coordinated multiple sprites to change costumes and synchronize rhythmic movements with music tracks using loop blocks and event-driven triggers.",
          achievement: "Learners mastered multi-sprite coordination, costume-based animation, and the use of 'wait' blocks to time choreography with audio elements."
        },
        {
          title: "Boxing Game (LEGO WeDo & Scratch)",
          desc: "Pupils built a motor-driven boxing arm and used a distance sensor to detect player movement. They programmed Scratch to trigger a punch when an object approached and tracked performance with a score counter and game timer.",
          achievement: "Successfully integrated sensor input to trigger physical motor actions and implemented game state variables like scoring and time limits."
        },
        {
          title: "Sort to Recycle Robot",
          desc: "Groups engineered a sorting truck designed to categorize recycling materials by size and shape. They programmed a tipping mechanism and iterated on the physical design to improve mechanical sorting accuracy.",
          achievement: "Applied engineering principles to automate waste management and demonstrated the ability to use iterative testing to refine mechanical sorting bed angles and barriers."
        }
      ],
      images: ["/y3-dance-party.png", "/y3-boxing-game.png", "/y3-recycle-robot.png"]
    },
    "Year 2 Coding and Robotics": {
      projects: [
        {
          title: "Create A Story (Scratch)",
          desc: "Young learners became digital authors by building interactive narratives. They used 'say' and 'wait' blocks to create timed dialogue between sprites, and implemented scene changes using multiple backdrops to structure a beginning, middle, and end.",
          achievement: "Mastered narrative sequencing, dialogue timing, and costume-based animations to convey a structured story in a digital environment."
        },
        {
          title: "Make a Chase Game (Scratch)",
          desc: "Students created a high-energy chase game where a player-controlled sprite avoids a chaser. They programmed arrow-key navigation, 'point towards' logic for AI movement, and a scoring system that updates upon collision.",
          achievement: "Developed skills in interactive controls, basic AI following-behavior, collision detection, and the use of variables to track live game data."
        },
        {
          title: "Pulling Robot (LEGO WeDo)",
          desc: "Pupils explored the concept of force by building a motorized pulling robot. They investigated how weight and surface friction affect a machine's ability to move objects, testing their builds on various textures like smooth tables and rough floors.",
          achievement: "Identified pulling as a physical force and understood the mechanical relationship between motor power, load weight, and environmental friction through hands-on testing."
        }
      ],
      images: ["/y2-digital-story.png", "/y2-chase-game.png", "/y2-pulling-robot.png"]
    },
    "Year 1 Coding and Robotics": {
      projects: [
        {
          title: "My First Clicker Game (Scratch)",
          desc: "Our youngest learners created an interactive game where clicking a sprite increases a score variable. They learned to implement 'when this sprite clicked' triggers, sound effects, and size-change animations to provide user feedback.",
          achievement: "Successfully introduced the concepts of event-driven programming and variable-based data tracking through simple user interface interactions."
        },
        {
          title: "Catching The Mouse (Scratch)",
          desc: "Pupils developed a timed challenge where they programmed a mouse to move to random coordinates. They implemented a countdown timer and a broadcast-based 'Game Over' screen to manage the game flow.",
          achievement: "Learned the fundamentals of random motion, repeat loops for timers, and using broadcast messages to trigger scene transitions."
        },
        {
          title: "Speed Race Car (LEGO WeDo)",
          desc: "Students built a motorized race car to investigate the relationship between hardware design and performance. They conducted comparative tests using different wheel sizes to observe how physical diameter affects distance and speed.",
          achievement: "Gained foundational experience in motor-hub assembly and applied simple scientific inquiry to identify factors that impact mechanical velocity."
        }
      ],
      images: ["/y1-clicker-game.png", "/y2-chase-game.png", "/y1-race-car.png"]
    }
  }
};