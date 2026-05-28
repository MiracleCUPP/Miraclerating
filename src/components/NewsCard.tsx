import React from 'react';
import { Link } from 'react-router-dom';
import { Calendar, ArrowRight, Pin } from 'lucide-react';
import { News } from '../types';
import { formatDate } from '../utils/storage';
import { motion } from 'framer-motion';

interface NewsCardProps {
  news: News;
  index?: number;
  variant?: 'default' | 'featured';
}

const NewsCard: React.FC<NewsCardProps> = ({ news, index = 0, variant = 'default' }) => {
  if (variant === 'featured') {
    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <Link to={`/news/${news.id}`} className="block group">
          <div className="relative h-[400px] lg:h-[500px] rounded-3xl overflow-hidden bg-[#151b20] border border-[#2f3943] shadow-[0_20px_50px_rgba(0,0,0,0.35)]">
            <img
              src={news.image}
              alt={news.title}
              className="w-full h-full object-cover opacity-85 grayscale-[20%] transition-transform duration-700 group-hover:scale-105 group-hover:grayscale-0"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#11161b] via-[#11161b]/55 to-transparent" />
            
            {news.isPinned && (
              <div className="absolute top-6 left-6 px-3 py-1.5 rounded-full text-xs font-bold uppercase bg-[#d4dbe2] text-[#151b20] flex items-center space-x-1.5">
                <Pin size={12} />
                <span>Закреплено</span>
              </div>
            )}

            <div className="absolute bottom-0 left-0 right-0 p-6 lg:p-8">
              <div className="flex items-center text-white/70 text-sm mb-3">
                <Calendar size={14} className="mr-2" />
                {formatDate(news.date)}
              </div>
              <h2 className="text-2xl lg:text-3xl font-bold text-white mb-3 group-hover:text-white/90 transition-colors">
                {news.title}
              </h2>
              <p className="text-white/70 mb-4 line-clamp-2 max-w-2xl">
                {news.shortText}
              </p>
              <div className="flex items-center text-white font-medium group-hover:translate-x-2 transition-transform duration-300">
                Читать далее
                <ArrowRight size={18} className="ml-2" />
              </div>
            </div>
          </div>
        </Link>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: index * 0.1 }}
    >
      <Link to={`/news/${news.id}`} className="block group">
        <div className="bg-[linear-gradient(145deg,#1e252d,#13181e)] backdrop-blur-sm rounded-2xl overflow-hidden border border-[#2f3943] hover:border-[#5a6672] transition-all duration-500 hover:transform hover:scale-[1.02] shadow-[0_18px_40px_rgba(0,0,0,0.28),inset_0_1px_0_rgba(255,255,255,0.04)]">
          {/* Image */}
          <div className="relative h-48 overflow-hidden">
            <img
              src={news.image}
              alt={news.title}
              className="w-full h-full object-cover opacity-85 grayscale-[25%] transition-transform duration-700 group-hover:scale-110 group-hover:grayscale-0"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#11161b]/85 to-transparent" />
            
            {news.isPinned && (
              <div className="absolute top-4 left-4 px-2.5 py-1 rounded-full text-xs font-bold uppercase bg-[#d4dbe2] text-[#151b20] flex items-center space-x-1">
                <Pin size={10} />
                <span>Закреплено</span>
              </div>
            )}
          </div>

          {/* Content */}
          <div className="p-5">
            <div className="flex items-center text-[#8d9aa6] text-xs mb-2">
              <Calendar size={12} className="mr-1.5" />
              {formatDate(news.date)}
            </div>
            
            <h3 className="text-lg font-bold text-[#edf2f6] mb-2 group-hover:text-white transition-colors line-clamp-2">
              {news.title}
            </h3>
            
            <p className="text-[#9aa8b3] text-sm mb-4 line-clamp-2">
              {news.shortText}
            </p>

            <div className="flex items-center text-[#e8edf2] font-medium text-sm group-hover:translate-x-1 transition-transform duration-300">
              Читать далее
              <ArrowRight size={16} className="ml-1" />
            </div>
          </div>
        </div>
      </Link>
    </motion.div>
  );
};

export default NewsCard;
