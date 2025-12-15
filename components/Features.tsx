"use client";
import { motion } from "framer-motion";
import { BsScissors, BsCameraReels, BsMagic } from "react-icons/bs";
import { MdAutoFixHigh, MdTranslate, MdOutlineEdit, MdSubtitles } from "react-icons/md";
import { IoVideocamOutline, IoTextOutline } from "react-icons/io5";

const features = [
    {
        id: "features",
        icon: <BsScissors className="w-8 h-8 text-[#FFD700]" />, // Yellow
        title: "AI Viral Clips",
        description: "Turn 1 hour of footage into 10+ viral shorts automatically. Our AI identifies the most engaging hooks.",
        gradient: "from-[#1F0936] to-[#0d0417]"
    },
    {
        id: "faceless",
        icon: <MdAutoFixHigh className="w-8 h-8 text-purple-400" />,
        title: "Faceless Video Gen",
        description: "No footage? No problem. Generate entire scripts, voiceovers, and visuals from a single prompt.",
        gradient: "from-[#1F0936] to-[#0d0417]"
    },
    {
        id: "b-roll",
        icon: <BsCameraReels className="w-8 h-8 text-blue-400" />,
        title: "Smart B-Roll",
        description: "Automatically inserts relevant stock footage and gifs to keep retention high throughout your video.",
        gradient: "from-[#1F0936] to-[#0d0417]"
    },
    {
        id: "subtitles",
        icon: <MdSubtitles className="w-8 h-8 text-pink-400" />,
        title: "Dynamic Captions",
        description: "97% of videos are watched without sound. Add word-by-word colorful animated captions instantly.",
        gradient: "from-[#1F0936] to-[#0d0417]"
    },
    {
        id: "clips",
        icon: <MdOutlineEdit className="w-8 h-8 text-green-400" />,
        title: "Precision Editor",
        description: "Fine-tune your clips with our powerful browser-based editor. Trim, cut, and polish in seconds.",
        gradient: "from-[#1F0936] to-[#0d0417]"
    },
    {
        id: "translation",
        icon: <MdTranslate className="w-8 h-8 text-orange-400" />,
        title: "AI Dubbing",
        description: "Expand your reach globally. Translate and dub your content into 20+ languages with voice cloning.",
        gradient: "from-[#1F0936] to-[#0d0417]"
    }
];

const Features = () => {
    return (
        <section className="py-24 px-4 sm:px-6 relative z-10" id="features-section">
            <div className="max-w-7xl mx-auto">
                <div className="text-center mb-16">
                    <motion.h2
                        initial={{ opacity: 0, y: 20 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true }}
                        className="text-3xl sm:text-4xl lg:text-5xl font-bold text-white mb-6"
                    >
                        Everything you need to <span className="text-[#FFD700]">Dominate</span>
                    </motion.h2>
                    <p className="text-gray-400 text-lg max-w-2xl mx-auto">
                        Stop juggling 5 different tools. Editur AI brings the entire viral video workflow into one powerful dashboard.
                    </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {features.map((feature, index) => (
                        <motion.div
                            key={feature.id}
                            id={feature.id} // Anchor link target
                            initial={{ opacity: 0, y: 20 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true }}
                            transition={{ delay: index * 0.1 }}
                            className={`p-8 rounded-2xl border border-white/5 bg-gradient-to-br ${feature.gradient} hover:border-[#FFD700]/30 transition-all duration-300 group hover:-translate-y-1 scroll-mt-32`}
                        >
                            <div className="bg-white/5 w-16 h-16 rounded-xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-300 border border-white/5">
                                {feature.icon}
                            </div>
                            <h3 className="text-xl font-bold text-white mb-3 group-hover:text-[#FFD700] transition-colors">{feature.title}</h3>
                            <p className="text-gray-400 leading-relaxed">
                                {feature.description}
                            </p>
                        </motion.div>
                    ))}
                </div>
            </div>
        </section>
    );
};

export default Features;
