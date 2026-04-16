'use client';
import { useState, useEffect, useMemo } from 'react';
import dynamic from 'next/dynamic';
import { GLOBAL_DATA } from '../lib/data';

const PDFView = dynamic(() => import('../components/PDFViewerComponent'), {
  ssr: false,
  loading: () => <div className="flex items-center justify-center h-full text-white">Loading PDF...</div>
});

export default function Home() {
  // --- 1. MOUNTED STATE ---
  const [isMounted, setIsMounted] = useState(false);

  // --- 2. SELECTION STATE ---
  const schoolList = Object.keys(GLOBAL_DATA);
  const [selectedSchool, setSelectedSchool] = useState(schoolList[0]);
  
  const availableClasses = useMemo(() => {
    // @ts-ignore
    return Object.keys(GLOBAL_DATA[selectedSchool] || {});
  }, [selectedSchool]);

  const [selectedClass, setSelectedClass] = useState(availableClasses[0]);

  // --- 3. STUDENT DATA STATE ---
  const [studentName, setStudentName] = useState("");
  
  // NEW: Gender State
  const [gender, setGender] = useState("Female");

  const [scores, setScores] = useState({
    cw: 17, understanding: 17, creativity: 15, teamwork: 18, assignment: 15
  });

  // --- 4. DYNAMIC REMARK LOGIC ---
  // This replaces the hardcoded const at the top
  const generateRemark = (name: string, sex: string) => {
    // Get first name or fallback
    const firstName = name ? name.split(' ')[0] : "The student";
    
    // Determine pronouns
    const heShe = sex === "Male" ? "He" : "She";
    const hisHer = sex === "Male" ? "his" : "her";
    const himHer = sex === "Male" ? "him" : "her";
    // Capitalized versions if needed mid-sentence, but usually He/She is start of sentence.

    return `${firstName} is easily one of the best students in ${hisHer} class. ${heShe} consistently demonstrates a strong understanding of coding concepts and completes ${hisHer} tasks with confidence and accuracy. ${hisHer} focus, discipline, and eagerness to learn are clear in everything ${heShe} does.
${heShe} actively participates in class, follows instructions carefully, and often goes beyond expectations in ${hisHer} projects.
${firstName}'s dedication and natural ability make ${himHer} a standout student and a joy to teach. ${heShe} is well-prepared for more advanced challenges and will no doubt continue to excel.`;
  };

  // Initialize remarks using the generator
  const [remarks, setRemarks] = useState(generateRemark("", "Female"));

  // --- 5. EFFECTS ---
  useEffect(() => {
    setIsMounted(true);
  }, []);

  // Force Class update on School change
  useEffect(() => {
    if (availableClasses.length > 0) {
      setSelectedClass(availableClasses[0]);
    }
  }, [selectedSchool, availableClasses]);

  // NEW: Auto-update remarks when Name or Gender changes
  useEffect(() => {
    setRemarks(generateRemark(studentName, gender));
  }, [studentName, gender]);

  // --- 6. DATA PREPARATION ---
  const activeClass = availableClasses.includes(selectedClass) 
    ? selectedClass 
    : availableClasses[0];

  // @ts-ignore
  const rawData = GLOBAL_DATA[selectedSchool]?.[activeClass];

  const currentClassData = {
    projects: Array.isArray(rawData?.projects) ? rawData.projects : [],
    images: Array.isArray(rawData?.images) ? rawData.images : []      
  };

  const pdfPayload = {
    schoolName: selectedSchool,
    className: activeClass,
    studentName: studentName || "Student Name",
    scores,
    remarks, // Pass the state directly (it's already formatted)
    projectDefaults: currentClassData
  };

  const handleScore = (key: string, val: string) => {
    setScores(prev => ({ ...prev, [key]: parseInt(val) || 0 }));
  };

  // --- 7. RENDER ---
  if (!isMounted) {
    return <div className="flex h-screen items-center justify-center bg-gray-50 text-blue-900">Loading Report Generator...</div>;
  }

  return (
    <div className="flex flex-col lg:flex-row h-screen bg-gray-50 text-slate-800">
      
      {/* CONTROLS */}
      <div className="w-full lg:w-1/3 p-6 overflow-y-auto border-r border-gray-200 bg-white shadow-xl z-10">
        <header className="mb-8 border-b pb-4">
          <h1 className="text-2xl font-bold text-blue-900">YEP Report Gen</h1>
        </header>

        <div className="space-y-4 mb-8 bg-blue-50 p-4 rounded-lg border border-blue-100">
          <div>
            <label className="block text-xs font-bold uppercase text-blue-800 mb-1">School</label>
            <select 
              className="w-full p-2 border border-gray-300 rounded outline-none"
              value={selectedSchool}
              onChange={(e) => setSelectedSchool(e.target.value)}
            >
              {schoolList.map(school => (
                <option key={school} value={school}>{school}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-blue-800 mb-1">Class / Club</label>
            <select 
              className="w-full p-2 border border-gray-300 rounded outline-none"
              value={activeClass} 
              onChange={(e) => setSelectedClass(e.target.value)}
            >
              {availableClasses.map(cls => (
                <option key={cls} value={cls}>{cls}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Inputs */}
        <div className="space-y-5">
          <div>
            <label className="block text-sm font-semibold mb-1">Student Name</label>
            <input 
              type="text" className="w-full p-2 border border-gray-300 rounded outline-none"
              placeholder="e.g. Adunola Yusuf"
              value={studentName} onChange={(e) => setStudentName(e.target.value)}
            />
          </div>

          {/* NEW: GENDER SELECTOR */}
          <div>
            <label className="block text-sm font-semibold mb-1">Gender</label>
            <select 
              className="w-full p-2 border border-gray-300 rounded outline-none"
              value={gender} 
              onChange={(e) => setGender(e.target.value)}
            >
              <option value="Female">Female</option>
              <option value="Male">Male</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-semibold mb-2">Scores</label>
            <div className="grid grid-cols-2 gap-3">
              {Object.keys(scores).map(key => (
                <div key={key}>
                  <label className="block text-[10px] uppercase font-bold text-gray-500 mb-1">{key}</label>
                  <input 
                    type="number" max="20" className="w-full p-2 border border-gray-300 rounded text-center outline-none"
                    value={scores[key as keyof typeof scores]} onChange={(e) => handleScore(key, e.target.value)}
                  />
                </div>
              ))}
            </div>
          </div>

          <div>
            <div className="flex justify-between items-end mb-1">
                <label className="block text-sm font-semibold">Remarks</label>
                <button 
                    onClick={() => setRemarks(generateRemark(studentName, gender))}
                    className="text-[10px] text-blue-600 underline cursor-pointer"
                >
                    Reset to Default
                </button>
            </div>
            <textarea 
              className="w-full p-2 border border-gray-300 rounded h-40 outline-none text-sm leading-relaxed"
              value={remarks} onChange={(e) => setRemarks(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* PREVIEW */}
      <div className="w-full lg:w-2/3 h-[600px] lg:h-auto bg-gray-600 flex flex-col">
        <div className="bg-gray-800 text-white text-xs py-2 px-4 flex justify-between items-center">
          <span>Preview</span>
          <span>{selectedSchool} - {activeClass}</span>
        </div>
        <div className="flex-1">
          {/* Key ensures re-render on crucial data changes */}
          <PDFView key={`${selectedSchool}-${activeClass}-${gender}`} data={pdfPayload} />
        </div>
      </div>

    </div>
  );
}