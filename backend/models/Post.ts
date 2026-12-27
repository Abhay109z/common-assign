import mongoose, { Schema, type Document } from 'mongoose';

export interface LikeSubdoc {
  userId: string;
  username: string;
}

export interface CommentSubdoc {
  _id: mongoose.Types.ObjectId;
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  text: string;
  createdAt: Date;
}

export interface PostDocument extends Document {
  authorId: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  content: string;
  imageUrl: string;
  likes: LikeSubdoc[];
  comments: CommentSubdoc[];
  createdAt: Date;
}

const likeSchema = new Schema<LikeSubdoc>(
  {
    userId: { type: String, required: true },
    username: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const commentSchema = new Schema<CommentSubdoc>(
  {
    userId: { type: String, required: true },
    username: { type: String, required: true, trim: true },
    displayName: { type: String, required: true, trim: true },
    avatarUrl: { type: String, default: '' },
    text: { type: String, required: true, trim: true, maxlength: 500 },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const postSchema = new Schema<PostDocument>(
  {
    authorId: { type: String, required: true, index: true },
    username: { type: String, required: true, trim: true, index: true },
    displayName: { type: String, required: true, trim: true },
    avatarUrl: { type: String, default: '' },
    content: { type: String, default: '', trim: true, maxlength: 2000 },
    imageUrl: { type: String, default: '' },
    likes: { type: [likeSchema], default: [] },
    comments: { type: [commentSchema], default: [] },
    createdAt: { type: Date, default: Date.now, index: true },
  },
  {
    collection: 'posts',
    versionKey: false,
  }
);

export const PostModel =
  (mongoose.models.Post as mongoose.Model<PostDocument>) ||
  mongoose.model<PostDocument>('Post', postSchema);
